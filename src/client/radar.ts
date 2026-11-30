// Netzdiagramm der Bereiche als SVG aus Daten, nach dem Vorbild der Quest (`radar()`), ohne HTML-Strings.
const NS = 'http://www.w3.org/2000/svg';
const CX = 180;
const CY = 150;
const R = 95;

interface AreaValue {
  name: string;
  percent: number;
}

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  return node;
}

function point(k: number, n: number, f: number): [number, number] {
  const a = ((-90 + (k * 360) / n) * Math.PI) / 180;
  return [CX + R * f * Math.cos(a), CY + R * f * Math.sin(a)];
}

const polygon = (values: number[], n: number) => values.map((f, k) => point(k, n, f).join(',')).join(' ');

export function radar(areas: AreaValue[]): SVGSVGElement {
  const n = areas.length;
  const root = svg('svg', { viewBox: '0 0 360 300', role: 'img', 'aria-label': 'Netzdiagramm der Bereiche' });
  for (const f of [1 / 3, 2 / 3, 1]) {
    root.append(svg('polygon', { points: polygon(Array(n).fill(f), n), fill: 'none', stroke: 'var(--line)' }));
  }
  areas.forEach((_, k) => {
    const [x, y] = point(k, n, 1);
    root.append(svg('line', { x1: CX, y1: CY, x2: x, y2: y, stroke: 'var(--line)' }));
  });
  const values = areas.map((a) => Math.max(a.percent / 100, 0.04));
  root.append(
    svg('polygon', {
      points: polygon(values, n),
      fill: 'var(--acc)',
      'fill-opacity': '.25',
      stroke: 'var(--acc)',
      'stroke-width': 2,
    }),
  );
  areas.forEach((area, k) => {
    const [x, y] = point(k, n, 1.2);
    const anchor = Math.abs(x - CX) < 5 ? 'middle' : x > CX ? 'start' : 'end';
    const label = svg('text', { x, y: y + 4, 'text-anchor': anchor });
    label.textContent = area.name;
    root.append(label);
  });
  return root;
}
