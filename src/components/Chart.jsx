// رسم بياني خطي بسيط مع خط الهدف
import { gregLabel } from '../lib/dates.js';

export default function LineChart({ points, target, unit = '', height = 160 }) {
  if (!points.length) return <div class="empty">ما فيه تسجيلات للحين</div>;
  const W = 600, H = height, P = 28;
  const vals = points.map((p) => p.v).concat(target != null && target !== '' ? [+target] : []);
  let min = Math.min(...vals), max = Math.max(...vals);
  if (min === max) { min -= 1; max += 1; }
  const pad = (max - min) * 0.15; min -= pad; max += pad;
  const x = (i) => (points.length === 1 ? W / 2 : P + (i * (W - 2 * P)) / (points.length - 1));
  const y = (v) => H - P - ((v - min) / (max - min)) * (H - 2 * P);
  // الاتجاه من اليمين لليسار (الأقدم يمين)
  const X = (i) => W - x(i);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  const area = d + ` L${X(points.length - 1).toFixed(1)},${H - P} L${X(0).toFixed(1)},${H - P} Z`;
  const last = points[points.length - 1];
  return (
    <div class="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img">
        <defs>
          <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--ink)" stop-opacity="0.12" /><stop offset="1" stop-color="var(--ink)" stop-opacity="0" /></linearGradient>
        </defs>
        <line x1={P} x2={W - P} y1={H - P} y2={H - P} stroke="var(--line)" />
        {target != null && target !== '' && (
          <g>
            <line x1={P} x2={W - P} y1={y(+target)} y2={y(+target)} stroke="var(--accent)" stroke-dasharray="5 5" stroke-width="1.5" />
            <text x={P} y={y(+target) - 6} class="lbl" fill="var(--accent)" style={{ fill: 'var(--accent)' }}>الهدف {target}</text>
          </g>
        )}
        <path d={area} fill="url(#g1)" />
        <path d={d} fill="none" stroke="var(--ink)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" />
        {points.map((p, i) => <circle cx={X(i)} cy={y(p.v)} r={i === points.length - 1 ? 5 : 3} fill={i === points.length - 1 ? 'var(--accent)' : 'var(--ink)'} />)}
        <text x={W - P} y={H - 8} class="lbl" text-anchor="end">{gregLabel(points[0].date)}</text>
        {points.length > 1 && <text x={P} y={H - 8} class="lbl" text-anchor="start">{gregLabel(last.date)}</text>}
      </svg>
    </div>
  );
}
