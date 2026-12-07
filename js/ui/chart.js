// SVG line chart used by Lifts and Body. Colours come from CSS variables / currentColor only.
import { esc, parse, ymd, fmt, one } from "../core/util.js";

const PAD = { L: 46, R: 16, T: 16, B: 26 };

const num = (n) => Math.round(n * 10) / 10;
const pointsAttr = (coords) => coords.map((c) => `${num(c[0])},${num(c[1])}`).join(" ");

/** Show a centred message instead of a chart. */
function drawEmpty(svg, W, H, message) {
  svg.innerHTML = `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" fill="currentColor" opacity=".55" font-size="14">${esc(message)}</text>`;
  svg.setAttribute("aria-label", message);
}

/** Value range shared by every series (plus the reference line when it is close enough to matter). */
function valueRange(all, ref, minPad) {
  let lo = Math.min(...all), hi = Math.max(...all);
  if (ref && Number.isFinite(ref.value)) {
    const span = hi - lo, near = Math.min(Math.abs(ref.value - lo), Math.abs(ref.value - hi));
    if ((ref.value >= lo && ref.value <= hi) || near <= Math.max(span * 4, 10)) { lo = Math.min(lo, ref.value); hi = Math.max(hi, ref.value); }
  }
  if (lo === hi) return [lo - 1, hi + 1];
  const pad = Math.max((hi - lo) * 0.18, minPad ?? 0.5);
  return [lo - pad, hi + pad];
}

/** Markup for one series: area + line + dots for "main", a dashed line for "dashed", dots only for "dots". */
function seriesMarkup(s, coords, { H, valFmt, W }, isMain) {
  const pts = s.points, style = s.style || "main";
  const line = pointsAttr(coords);
  if (style === "dashed") return `<polyline fill="none" stroke="currentColor" opacity=".55" stroke-width="2" stroke-dasharray="5 5" stroke-linejoin="round" points="${line}"/>`;
  const dots = pts.map((p, i) => `<circle cx="${num(coords[i][0])}" cy="${num(coords[i][1])}" r="${i === pts.length - 1 && isMain ? 5 : 3.5}" fill="var(--acc)"><title>${esc(fmt(p.date))}: ${esc(valFmt(p.value))}</title></circle>`).join("");
  if (style === "dots") return dots;
  const last = coords.at(-1);
  const area = `<polygon fill="var(--acc)" opacity=".08" points="${line} ${num(last[0])},${H - PAD.B} ${num(coords[0][0])},${H - PAD.B}"/>`;
  const stroke = `<polyline fill="none" stroke="var(--acc)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="${line}"/>`;
  const label = isMain ? `<text x="${num(Math.min(W - PAD.R, last[0] + 4))}" y="${num(Math.max(PAD.T + 12, last[1] - 10))}" text-anchor="end" font-size="12" font-weight="700" fill="currentColor">${esc(valFmt(pts.at(-1).value))}</text>` : "";
  return (isMain ? area : "") + stroke + dots + label;
}

/**
 * Draw a line chart into an <svg> that has a size (see .fig in base.css).
 * series: [{ points: [{ date, value }], style: "main" | "dashed" | "dots", label }]
 * opts: { ref: { value, label }, format(v), empty: "message", aria: "description", minPad }
 */
export function lineChart(svg, series, opts = {}) {
  const W = svg.clientWidth, H = svg.clientHeight;
  if (!W || !H) return;
  const list = (series || []).filter((s) => s && s.points && s.points.length);
  const mainIdx = Math.max(0, list.findIndex((s) => (s.style || "main") === "main"));
  const main = list[mainIdx];
  if (!main || main.points.length < 2) return drawEmpty(svg, W, H, opts.empty || "Not enough data yet");

  const { L, R, T, B } = PAD, valFmt = opts.format || ((v) => one(v));
  const dates = list.flatMap((s) => s.points.map((p) => parse(p.date).getTime()));
  const t0 = Math.min(...dates), span = Math.max(1, Math.max(...dates) - t0);
  const [lo, hi] = valueRange(list.flatMap((s) => s.points.map((p) => p.value)), opts.ref, opts.minPad);
  const x = (d) => L + ((parse(d).getTime() - t0) / span) * (W - L - R);
  const y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);

  const ticks = [lo + (hi - lo) * 0.15, (lo + hi) / 2, hi - (hi - lo) * 0.15];
  const grid = ticks.map((v) => `<line x1="${L}" x2="${W - R}" y1="${num(y(v))}" y2="${num(y(v))}" stroke="currentColor" opacity=".12"/><text x="${L - 6}" y="${num(y(v) + 4)}" text-anchor="end" font-size="12" fill="currentColor" opacity=".6">${esc(valFmt(v))}</text>`).join("");

  let ref = "";
  if (opts.ref && Number.isFinite(opts.ref.value) && opts.ref.value >= lo && opts.ref.value <= hi) {
    const ry = num(y(opts.ref.value));
    const text = opts.ref.label || valFmt(opts.ref.value);
    ref = `<line x1="${L}" x2="${W - R}" y1="${ry}" y2="${ry}" stroke="var(--acc)" stroke-width="1.5" stroke-dasharray="2 4" opacity=".8"/><text x="${W - R}" y="${ry - 4}" text-anchor="end" font-size="11" font-weight="700" fill="var(--acc)">${esc(text)}</text>`;
  }

  // Draw the main series last so it sits on top of the supporting ones.
  const order = list.map((s, i) => i).sort((a, b) => (a === mainIdx) - (b === mainIdx));
  const body = order.map((i) => seriesMarkup(list[i], list[i].points.map((p) => [x(p.date), y(p.value)]), { H, W, valFmt }, i === mainIdx)).join("");

  const first = main.points[0], last = main.points.at(-1);
  const ends = W > 380 ? `<text x="${L}" y="${H - 6}" font-size="12" fill="currentColor" opacity=".6">${esc(fmt(ymd(new Date(t0))))}</text><text x="${W - R}" y="${H - 6}" text-anchor="end" font-size="12" fill="currentColor" opacity=".6">${esc(fmt(last.date))}</text>` : "";

  svg.innerHTML = grid + ref + body + ends;
  svg.setAttribute("aria-label", opts.aria || `${main.label || "Trend"}: ${valFmt(first.value)} on ${fmt(first.date)}, ${valFmt(last.value)} on ${fmt(last.date)}`);
}

/**
 * Keep a chart sized to its container: redraws when the container resizes (including the first time it
 * becomes visible). Returns a function that redraws now.
 */
export function autoChart(figEl, draw) {
  let raf = 0;
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }).observe(figEl);
  }
  return () => draw();
}
