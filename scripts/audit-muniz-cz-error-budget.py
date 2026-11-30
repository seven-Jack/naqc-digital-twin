#!/usr/bin/env python3
"""Independent recomputation of the CZ error budget, Muniz et al. PRX Quantum 6, 020334, Table II.

Uses the model UV pulse of scripts/solve-muniz-cz-pulse.py (T = 136 ns, omega/2pi = 9.72 MHz,
U/h = 160 MHz, Delta = 0, Omega/2pi = 8.915082 MHz, A = 0.657101, theta = -0.559455) and the Blackman
Y(pi/2)-X(pi)-Y(pi/2) clock composite of 65 + 130 + 65 us. The clock is integrated with exact 2 x 2
steps, the UV pulse with scipy DOP853. Gaussian averages use a 21-node Gauss-Hermite rule here; the
browser uses three nodes. Compare with src/physics/munizGateErrors.ts and tests/munizGateErrors.test.ts.

Requires numpy and scipy. Runs in about ten seconds.
"""
import json

import numpy as np
from numpy.polynomial.hermite_e import hermegauss
from scipy.integrate import solve_ivp
from scipy.special import eval_laguerre

TWO_PI = 2 * np.pi
PI_DURATION = 130e-6
ELEMENTS = [('Y', np.pi / 2, 65e-6), ('X', np.pi, 130e-6), ('Y', np.pi / 2, 65e-6)]
CLOCK_PEAK = np.pi / (0.42 * PI_DURATION)
BLACKMAN_SQUARE_MEAN = 0.42 ** 2 + 0.5 ** 2 / 2 + 0.08 ** 2 / 2
T = 136e-9
MODULATION = TWO_PI * 9.72e6
INTERACTION = TWO_PI * 160e6
RABI, AMPLITUDE, THETA = TWO_PI * 8.915082e6, 0.657101, -0.559455


def blackman(x):
    return 0.42 - 0.5 * np.cos(2 * np.pi * x) + 0.08 * np.cos(4 * np.pi * x) if 0 < x < 1 else 0.0


def clock_pulse(detuning=0.0, area_scale=1.0, light_shift_peak=0.0, steps_per_pi=1300):
    """Propagator on (|1>, |c>) for H = -delta|c><c| + (Omega/2)(e^{i phi}|c><1| + h.c.)."""
    unitary = np.eye(2, dtype=complex)
    psi = np.array([1, 0], complex)
    clock_time = 0.0
    for axis, _area, duration in ELEMENTS:
        phase = 0.0 if axis == 'X' else np.pi / 2
        steps = max(3, round(steps_per_pi * duration / PI_DURATION))
        dt = duration / steps
        for k in range(steps):
            envelope = blackman((k + 0.5) / steps)
            omega = CLOCK_PEAK * area_scale * envelope
            delta = detuning + light_shift_peak * (envelope ** 2 - BLACKMAN_SQUARE_MEAN)
            hamiltonian = np.array([[0, omega / 2 * np.exp(-1j * phase)], [omega / 2 * np.exp(1j * phase), -delta]])
            values, vectors = np.linalg.eigh(hamiltonian)
            step = vectors @ np.diag(np.exp(-1j * values * dt)) @ vectors.conj().T
            before = abs(psi[1]) ** 2
            psi = step @ psi
            clock_time += (before + abs(psi[1]) ** 2) / 2 * dt
            unitary = step @ unitary
    return unitary, clock_time


def uv_amplitudes(detuning=0.0, rabi_scale=1.0, decay=0.0):
    rabi = RABI * rabi_scale

    def phase(t):
        return AMPLITUDE * np.cos(MODULATION * t - THETA)

    def single(t, y):
        c = rabi / 2 * np.exp(1j * phase(t))
        return -1j * np.array([np.conj(c) * y[1], c * y[0] + (-detuning - 0.5j * decay) * y[1]])

    def pair(t, y):
        c = rabi / np.sqrt(2) * np.exp(1j * phase(t))
        return -1j * np.array([
            np.conj(c) * y[1],
            c * y[0] + (-detuning - 0.5j * decay) * y[1] + np.conj(c) * y[2],
            c * y[1] + (INTERACTION - 2 * detuning - 1j * decay) * y[2],
        ])

    options = dict(rtol=1e-11, atol=1e-13, method='DOP853')
    return (solve_ivp(single, (0, T), np.array([1, 0], complex), **options).y[0, -1],
            solve_ivp(pair, (0, T), np.array([1, 0, 0], complex), **options).y[0, -1])


def cz_process(clock_a, clock_b, single, pair, gap_phase=1.0):
    def shelved(unitary, bit):
        return np.array([1, 0, 0], complex) if bit == 0 else np.array([0, unitary[0, 0], unitary[1, 0]])

    process = np.zeros((4, 4), complex)
    leakage, loss = np.zeros(4), np.zeros(4)
    for column, (bit_a, bit_b) in enumerate([(0, 0), (0, 1), (1, 0), (1, 1)]):
        state = np.outer(shelved(clock_a, bit_a), shelved(clock_b, bit_b))
        factor = np.ones((3, 3), complex)
        for i in range(3):
            for j in range(3):
                clocks = (i == 2) + (j == 2)
                factor[i, j] = 1 if clocks == 0 else (single * gap_phase if clocks == 1 else pair * gap_phase ** 2)
        state = state * factor
        loss[column] = 1 - np.sum(abs(state) ** 2)
        lift_a = np.eye(3, dtype=complex)
        lift_a[1:, 1:] = clock_a
        lift_b = np.eye(3, dtype=complex)
        lift_b[1:, 1:] = clock_b
        state = lift_a @ state @ lift_b.T
        for row, (out_a, out_b) in enumerate([(0, 0), (0, 1), (1, 0), (1, 1)]):
            process[row, column] = state[out_a, out_b]
        leakage[column] = np.sum(abs(state) ** 2) - np.sum(abs(process[:, column]) ** 2)
    return process, leakage, loss


def fidelity(process, alpha):
    correction = np.diag([1, np.exp(1j * alpha), np.exp(1j * alpha), np.exp(2j * alpha)])
    m = np.diag([1, 1, 1, -1]) @ correction @ process
    return (np.real(np.trace(m @ m.conj().T)) + abs(np.trace(m)) ** 2) / 20


def main():
    nominal_clock, clock_time = clock_pulse()
    single, pair = uv_amplitudes()
    nominal, _, nominal_loss = cz_process(nominal_clock, nominal_clock, single, pair)
    alpha = -np.angle(nominal[1, 1])
    reference = fidelity(nominal, alpha)
    nodes, weights = hermegauss(21)
    weights = weights / weights.sum()

    def row(process, leakage, loss):
        return np.array([reference - fidelity(process, alpha), leakage.mean(), loss.mean() - nominal_loss.mean()])

    def gaussian(make):
        return sum(w * row(*make(z)) for z, w in zip(nodes, weights))

    rows = {}
    rows['clock-static-detuning'] = gaussian(lambda z: (lambda u: cz_process(
        u, u, single, pair, np.exp(1j * TWO_PI * 33 * z * T)))(clock_pulse(detuning=TWO_PI * 33 * z, steps_per_pi=650)[0]))

    eta, mean_phonons, levels = 0.26, 0.25, 31
    occupation = np.array([mean_phonons ** n / (1 + mean_phonons) ** (n + 1) for n in range(levels)])
    occupation /= occupation.sum()
    rabi = np.array([np.exp(-eta ** 2 / 2) * eval_laguerre(n, eta ** 2) for n in range(levels)])
    scales = rabi / np.sum(occupation * rabi)
    thermal = [clock_pulse(area_scale=s, steps_per_pi=400)[0] for s in scales]
    rows['clock-temperature'] = sum(occupation[i] * occupation[j] * row(*cz_process(thermal[i], thermal[j], single, pair))
                                    for i in range(levels) for j in range(levels))
    single_pulse_thermal = sum(occupation[n] * abs(thermal[n][0, 0]) ** 2 for n in range(levels))

    shifted = clock_pulse(light_shift_peak=TWO_PI * 125)[0]
    rows['clock-light-shift'] = row(*cz_process(shifted, shifted, single, pair))
    clock_loss = (2 * clock_time + T) / 5
    rows['clock-loss'] = np.array([clock_loss, 0, clock_loss])

    decayed = uv_amplitudes(decay=1 / 65e-6)
    rows['uv-t1'] = row(*cz_process(nominal_clock, nominal_clock, *decayed))
    rows['uv-t2star'] = gaussian(lambda z: cz_process(nominal_clock, nominal_clock, *uv_amplitudes(detuning=z / 3.4e-6)))
    rows['uv-repeatability'] = gaussian(lambda z: cz_process(nominal_clock, nominal_clock, *uv_amplitudes(rabi_scale=1 + 0.004 * z)))

    print(json.dumps({
        'reference_infidelity': 1 - reference,
        'reference_residual_loss': nominal_loss.mean(),
        'clock_time_per_composite_s': clock_time,
        'single_pulse_thermal_transfer_error': single_pulse_thermal,
        'rows': {key: {'infidelity': value[0], 'leakage': max(0.0, value[1]), 'loss': max(0.0, value[2])} for key, value in rows.items()},
    }, indent=2))


if __name__ == '__main__':
    main()
