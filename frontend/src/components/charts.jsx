import { useEffect, useRef, useState } from 'react';

// Lightweight SVG charts (no chart library). Single series each, so the title names the series
// and no legend is needed. Every chart has a hover tooltip and an accessible text summary.

// draw at the real pixel width of the container, so text never gets scaled down
function useWidth(initial = 640) {
  const ref = useRef(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

function niceMax(v) {
  if (v <= 0) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

// Vertical bars. data: [{ label, value, sub? }]
export function BarChart({ data, height = 220, format = (v) => v, title }) {
  const [hover, setHover] = useState(null);
  const [ref, W] = useWidth();
  const pad = { t: 12, r: 8, b: 28, l: 36 };
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const iw = W - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const step = iw / data.length;
  const bw = Math.min(28, step * 0.62);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max);
  const y = (v) => pad.t + ih - (v / max) * ih;
  const summary = `${title}: ${data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}`;

  return (
    <div className="chart" ref={ref}>
      <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={summary}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="grid" />
            <text x={pad.l - 8} y={y(t) + 4} className="axis" textAnchor="end">
              {format(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.l + i * step + (step - bw) / 2;
          const h = Math.max(0, (d.value / max) * ih);
          const r = Math.min(4, h / 2);
          return (
            <g key={d.label + i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={pad.l + i * step} y={pad.t} width={step} height={ih} fill="transparent" />
              {h > 0 && (
                <path
                  className={`bar ${hover === i ? 'on' : ''} ${d.muted ? 'muted' : ''}`}
                  d={`M${x},${pad.t + ih} V${pad.t + ih - h + r} q0,-${r} ${r},-${r} h${bw - 2 * r} q${r},0 ${r},${r} V${pad.t + ih} z`}
                />
              )}
              {(data.length <= 14 ? true : i % 2 === 0) && (
                <text x={pad.l + i * step + step / 2} y={height - 8} className="axis" textAnchor="middle">
                  {d.label}
                </text>
              )}
            </g>
          );
        })}
        <line x1={pad.l} x2={W - pad.r} y1={pad.t + ih} y2={pad.t + ih} className="baseline" />
      </svg>
      {hover !== null && (
        <div className="chart-tip" style={{ left: `${((pad.l + hover * step + step / 2) / W) * 100}%`, top: `${(y(data[hover].value) / height) * 100}%` }}>
          <strong>{format(data[hover].value)}</strong>
          <span>{data[hover].tip || data[hover].label}</span>
          {data[hover].sub && <span>{data[hover].sub}</span>}
        </div>
      )}
    </div>
  );
}

// Area + line with a crosshair. data: [{ label, value }]
export function AreaChart({ data, height = 220, format = (v) => v, title }) {
  const [hover, setHover] = useState(null);
  const [ref, W] = useWidth();
  const pad = { t: 14, r: 16, b: 28, l: 48 };
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const iw = W - pad.l - pad.r;
  const ih = height - pad.t - pad.b;
  const x = (i) => pad.l + (data.length === 1 ? iw / 2 : (i / (data.length - 1)) * iw);
  const y = (v) => pad.t + ih - (v / max) * ih;
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.value)}`).join(' ');
  const area = `${line} L${x(data.length - 1)},${pad.t + ih} L${x(0)},${pad.t + ih} Z`;
  const ticks = [0, 0.5, 1].map((f) => f * max);
  const summary = `${title}: ${data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}`;

  const onMove = (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    const i = Math.round(((px - pad.l) / iw) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };

  return (
    <div className="chart" ref={ref}>
      <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={summary} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id="area-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" className="area-stop-1" />
            <stop offset="100%" className="area-stop-2" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} className="grid" />
            <text x={pad.l - 8} y={y(t) + 4} className="axis" textAnchor="end">
              {format(t)}
            </text>
          </g>
        ))}
        <path d={area} fill="url(#area-fill)" />
        <path d={line} className="line" />
        {data.map((d, i) => (
          <text key={d.label} x={x(i)} y={height - 8} className="axis" textAnchor="middle">
            {d.label}
          </text>
        ))}
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + ih} className="crosshair" />
            <circle cx={x(hover)} cy={y(data[hover].value)} r="5" className="dot" />
          </g>
        )}
      </svg>
      {hover !== null && (
        <div className="chart-tip" style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(data[hover].value) / height) * 100}%` }}>
          <strong>{format(data[hover].value)}</strong>
          <span>{data[hover].tip || data[hover].label}</span>
        </div>
      )}
    </div>
  );
}

// Horizontal ranked bars with the value printed (good for "by department")
export function RankBars({ data, format = (v) => v, limit = 6 }) {
  const rows = data.slice(0, limit);
  const max = Math.max(...rows.map((d) => d.value), 1);
  return (
    <ul className="rank-bars">
      {rows.map((d) => (
        <li key={d.name} title={`${d.name}: ${format(d.value)}`}>
          <div className="rank-top">
            <span>{d.name}</span>
            <strong>{format(d.value)}</strong>
          </div>
          <div className="rank-track">
            <div className="rank-fill" style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

// One stacked bar that splits a whole into labelled parts (status breakdown). parts: [{ label, value, tone }]
export function SplitBar({ parts }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div className="split">
      <div className="split-bar" role="img" aria-label={parts.map((p) => `${p.label} ${p.value}`).join(', ')}>
        {total === 0 ? (
          <span className="split-empty" />
        ) : (
          parts.filter((p) => p.value > 0).map((p) => <span key={p.label} className={`split-seg tone-${p.tone}`} style={{ flexGrow: p.value }} title={`${p.label}: ${p.value}`} />)
        )}
      </div>
      <ul className="split-legend">
        {parts.map((p) => (
          <li key={p.label}>
            <span className={`legend-dot tone-${p.tone}`} />
            <span className="muted">{p.label}</span>
            <strong>{p.value}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}
