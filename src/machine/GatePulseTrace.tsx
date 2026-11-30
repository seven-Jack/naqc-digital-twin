import type { CSSProperties } from 'react';
import { formatDuration, formatSigned, sampleAt, type PulseTrace } from './gatePulseTraces';

// Plot area in viewBox units: drive band y 0–24, population band y 34–100.
const driveTop = 2;
const driveBase = 24;
const populationTop = 34;
const populationHeight = 66;
const phaseSpanRad = 0.8;

const x = (fraction: number) => fraction * 1000;
const populationY = (value: number) => populationTop + (1 - value) * populationHeight;

function polyline(xs: readonly number[], values: readonly number[], y: (value: number) => number) {
  return xs.map((fraction, i) => `${x(fraction).toFixed(1)},${y(values[i]).toFixed(2)}`).join(' ');
}

function envelopePath(trace: PulseTrace) {
  const height = driveBase - driveTop;
  const points = trace.xs.map((fraction, i) => `L${x(fraction).toFixed(1)},${(driveBase - trace.envelope[i] * height).toFixed(2)}`);
  return `M0,${driveBase} ${points.join(' ')} L1000,${driveBase} Z`;
}

const percent = (value: number) => `${(value * 100).toFixed(value > 0.9995 || value < 0.0005 ? 0 : 1)}%`;

/** Pulse drive and two-atom populations of one gate step, with a cursor at the replay position. */
export function GatePulseTrace({ trace, progress, accent }: { trace: PulseTrace; progress: number | null; accent: string }) {
  const at = progress === null ? null : Math.min(1, Math.max(0, progress));
  const phaseY = (phase: number) => (driveTop + driveBase) / 2 - phase / phaseSpanRad * (driveBase - driveTop) / 2;
  const time = at === null ? null : formatDuration(at * trace.durationS);
  return <figure className="gate-trace" aria-label="脉冲与布居曲线" style={{ '--trace-accent': accent } as CSSProperties}
    data-pulse={trace.pulse} data-progress={at === null ? undefined : at.toFixed(3)}>
    <div className="gate-trace-frame">
      <div className="gate-trace-area">
        <span className="gate-trace-axis" style={{ top: `${(driveTop + driveBase) / 2}%` }}>{trace.laserPhase ? 'Ω·φ' : 'Ω'}</span>
        <span className="gate-trace-axis" style={{ top: `${populationTop}%` }}>1</span>
        <span className="gate-trace-axis" style={{ top: `${populationTop + populationHeight / 2}%` }}>½</span>
        <span className="gate-trace-axis" style={{ top: '100%' }}>0</span>
        <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="gate-trace-grid" d={`M0,${populationTop}H1000 M0,${populationTop + populationHeight / 2}H1000 M0,100H1000 M0,${driveBase}H1000`} />
          {trace.segments.slice(1).map(segment => <path key={segment.start} className="gate-trace-boundary" d={`M${x(segment.start)},0V100`} />)}
          <path className="gate-trace-drive" d={envelopePath(trace)} />
          {trace.laserPhase && <polyline className="gate-trace-phase" points={polyline(trace.xs, trace.laserPhase, phaseY)} />}
          {trace.series.map(series => <polyline key={series.key} className="gate-trace-line" data-tone={series.tone}
            points={polyline(trace.xs, series.values, populationY)} />)}
        </svg>
        {at !== null && <>
          <span className="gate-trace-cursor" style={{ left: `${at * 100}%` }} />
          {trace.series.map(series => <i key={series.key} className="gate-trace-dot" data-tone={series.tone}
            style={{ left: `${at * 100}%`, top: `${populationY(sampleAt(series.values, at))}%` }} />)}
        </>}
        {trace.markers.map(marker => <span key={marker.at} className="gate-trace-marker"
          data-align={marker.at === 0 ? 'start' : marker.at === 1 ? 'end' : undefined}
          style={{ left: `${marker.at * 100}%` }}>{marker.label}</span>)}
        <span className="gate-trace-tick" data-align="start" style={{ left: 0 }}>0</span>
        {trace.segments.map(segment => <span key={segment.start} className="gate-trace-segment"
          style={{ left: `${(segment.start + segment.end) * 50}%` }}>{segment.label}</span>)}
        <span className="gate-trace-tick" data-align="end" style={{ left: '100%' }}>{formatDuration(trace.durationS)}</span>
      </div>
    </div>
    <figcaption>
      {trace.series.map(series => <span key={series.key} className="gate-trace-key" data-tone={series.tone}>
        <i aria-hidden="true" />{series.label}<b>{at === null ? '—' : percent(sampleAt(series.values, at))}</b>
      </span>)}
      {trace.laserPhase && <span className="gate-trace-key" data-tone="phase"><i aria-hidden="true" />φ(t)
        <b>{at === null ? '—' : `${formatSigned(sampleAt(trace.laserPhase, at), 2)} rad`}</b></span>}
      <span className="gate-trace-time">{time === null ? `脉冲 ${formatDuration(trace.durationS)}` : `t = ${time} / ${formatDuration(trace.durationS)}`}</span>
    </figcaption>
  </figure>;
}
