#!/usr/bin/env python3
"""Solve and audit the model CZ pulse of the gate panel.

Hamiltonian: Muniz et al., PRX Quantum 6, 020334 (2025), Appendix E,
  H01 = -Δ|0r><0r| + (Ω/2)(e^{iφ}|0r><0c| + h.c.)
  H11 = -Δ|W><W| + (U - 2Δ)|rr><rr| + (Ω/√2)[e^{iφ}(|W><cc| + |rr><W|) + h.c.]
with φ(t) = A cos(ωt - θ) and a square pulse of length T.

The model keeps the published T = 136 ns, ω/2π = 9.72 MHz and U/h = 160 MHz, sets Δ = 0 and
maximises the average CZ fidelity over Ω, A and θ. It then reports the checks quoted in
docs/QUANTUM_COMPUTER.md#门脉冲动力学 and references/knowledge/muniz-cz-pulse-dynamics.md.

Requires numpy and scipy. Runs in about a minute.
"""
import json

import numpy as np
from scipy.integrate import quad, solve_ivp
from scipy.optimize import minimize, minimize_scalar

TWO_PI = 2 * np.pi
T = 136e-9
OMEGA_MOD = TWO_PI * 9.72e6
U = TWO_PI * 160e6
LIFETIME = 65e-6
PUBLISHED = dict(A=0.733, theta=-0.625, detuning=TWO_PI * -649e3)


def sectors(rabi, amplitude, theta, detuning=0.0, interaction=U, conjugate=False):
    sign = -1 if conjugate else 1

    def phase(t):
        return sign * amplitude * np.cos(OMEGA_MOD * t - theta)

    def single(t, y):
        c = rabi / 2 * np.exp(1j * phase(t))
        return -1j * np.array([np.conj(c) * y[1], c * y[0] - detuning * y[1]])

    def pair(t, y):
        c = rabi / np.sqrt(2) * np.exp(1j * phase(t))
        return -1j * np.array([
            np.conj(c) * y[1],
            c * y[0] - detuning * y[1] + np.conj(c) * y[2],
            c * y[1] + (interaction - 2 * detuning) * y[2],
        ])

    options = dict(rtol=1e-12, atol=1e-14, method='DOP853', dense_output=True)
    return (solve_ivp(single, (0, T), np.array([1, 0], complex), **options),
            solve_ivp(pair, (0, T), np.array([1, 0, 0], complex), **options))


def fidelity(a01, a11):
    corrected = a11 * np.exp(-2j * np.angle(a01))
    trace = 1 + 2 * abs(a01) - corrected
    return (abs(trace) ** 2 + 1 + 2 * abs(a01) ** 2 + abs(a11) ** 2) / 20


def gate_fidelity(*args, **kwargs):
    s01, s11 = sectors(*args, **kwargs)
    return fidelity(s01.y[0, -1], s11.y[0, -1])


def best_over_rabi(amplitude, theta, detuning, **kwargs):
    result = minimize_scalar(lambda mhz: -gate_fidelity(TWO_PI * mhz * 1e6, amplitude, theta, detuning, **kwargs),
                             bounds=(8.0, 10.0), method='bounded', options={'xatol': 1e-6})
    return -result.fun, result.x


def main():
    start = [8.905, 0.665, -0.559]
    solved = minimize(lambda x: 1 - gate_fidelity(TWO_PI * x[0] * 1e6, x[1], x[2]), start, method='Nelder-Mead',
                      options={'xatol': 1e-10, 'fatol': 1e-15, 'maxiter': 4000, 'adaptive': True})
    rabi_mhz, amplitude, theta = solved.x
    rabi = TWO_PI * rabi_mhz * 1e6
    s01, s11 = sectors(rabi, amplitude, theta)
    a01, a11 = s01.y[0, -1], s11.y[0, -1]
    phi01, phi11 = np.angle(a01), np.angle(a11)
    entangling = (phi11 - 2 * phi01 + np.pi) % TWO_PI - np.pi

    single_time = quad(lambda t: abs(s01.sol(t)[1]) ** 2, 0, T, limit=500)[0]
    pair_time = quad(lambda t: abs(s11.sol(t)[1]) ** 2 + 2 * abs(s11.sol(t)[2]) ** 2, 0, T, limit=500)[0]
    decay_loss = (2 * single_time + pair_time) / (4 * LIFETIME)

    f0 = gate_fidelity(rabi, amplitude, theta)
    ratio = 0.01
    plus = gate_fidelity(rabi, amplitude, theta, detuning=ratio * rabi)
    minus = gate_fidelity(rabi, amplitude, theta, detuning=-ratio * rabi)
    curvature = ((1 - plus) + (1 - minus) - 2 * (1 - f0)) / (2 * ratio ** 2)

    checkpoints = []
    for fraction in (0.25, 0.5, 0.75):
        y01, y11 = s01.sol(fraction * T), s11.sol(fraction * T)
        checkpoints.append({
            'fraction': fraction, 'p0c': abs(y01[0]) ** 2, 'p0r': abs(y01[1]) ** 2,
            'pcc': abs(y11[0]) ** 2, 'pw': abs(y11[1]) ** 2, 'prr': abs(y11[2]) ** 2,
        })

    published = {}
    for name, conjugate, detuning_sign in (('paper convention', False, 1), ('conjugate phase', True, 1),
                                           ('opposite detuning', False, -1), ('conjugate phase, opposite detuning', True, -1)):
        f_fixed, rabi_fixed = best_over_rabi(PUBLISHED['A'], PUBLISHED['theta'], detuning_sign * PUBLISHED['detuning'],
                                             conjugate=conjugate)
        published[name] = {'best_fidelity': f_fixed, 'rabi_MHz': rabi_fixed}

    print(json.dumps({
        'model': {'rabi_MHz': rabi_mhz, 'A_rad': amplitude, 'theta_rad': theta, 'infidelity': 1 - f0},
        'phases_rad': {'phi01': phi01, 'phi11': phi11, 'entangling': entangling},
        'rydberg_time_over_T': {'single': single_time / T, 'pair': pair_time / T},
        'decay_loss_per_pair': decay_loss,
        'static_detuning_curvature': curvature,
        'checkpoints': checkpoints,
        'published_parameters_in_model': published,
    }, indent=2))


if __name__ == '__main__':
    main()
