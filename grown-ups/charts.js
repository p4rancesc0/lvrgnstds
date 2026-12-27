/* The charts of the page for grown-ups: columns with their uncertainty, lines, bars. Plain SVG and HTML, no library.
   Every text goes in with textContent, because names and answers can come from a file. */
const Charts = (() => {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  function svg(tag, attrs = {}, text) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function html(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  const colour = by => `var(--${by})`;
  const percent = p => `${Math.round(p * 100)}%`;

  /* ── the little box with the numbers: same content for the mouse, the finger and the keyboard ── */
  const tip = document.getElementById('tip');
  function showTip(title, rows, x, y) {
    tip.replaceChildren(html('b', '', title), ...rows.map(r => { const d = html('div'), k = html('i'); k.style.setProperty('--c', colour(r.by)); d.append(k, html('strong', '', r.value), html('span', '', r.label)); return d; }));
    tip.hidden = false;
    const b = tip.getBoundingClientRect();
    tip.style.left = `${Math.max(8, Math.min(innerWidth - b.width - 8, x - b.width / 2))}px`;
    tip.style.top = `${y - b.height - 14 > 8 ? y - b.height - 14 : y + 18}px`;
  }
  const hideTip = () => { tip.hidden = true; };
  // moving to a chart with the keyboard scrolls the page: there the box follows, otherwise it goes away
  let focused = null;
  addEventListener('scroll', () => focused ? focused() : hideTip(), { passive: true });
  function withTip(area, title, rows) {
    area.setAttribute('tabindex', '0'); area.setAttribute('role', 'img');
    area.setAttribute('aria-label', `${title}: ${rows.map(r => `${r.label} ${r.value}`).join(', ')}`);
    const at = () => { const b = area.getBoundingClientRect(); showTip(title, rows, b.left + b.width / 2, b.top + b.height * .3); };
    area.addEventListener('pointerenter', at); area.addEventListener('focus', () => { if (area.matches(':focus-visible')) focused = at; at(); }); area.addEventListener('click', at);
    area.addEventListener('pointerleave', hideTip); area.addEventListener('blur', () => { focused = null; hideTip(); });
  }

  function legend(series) {
    const l = html('div', 'legend');
    if (series.length > 1) for (const s of series) { const i = html('span'), k = html('i', 'key'); k.style.setProperty('--c', colour(s.by)); i.append(k, s.name); l.append(i); }
    return l;
  }
  // the same numbers as a table, for whoever cannot or does not want to read the chart
  function numbers(head, rows) {
    const d = html('details'), t = html('table'), h = html('tr');
    head.forEach((x, i) => h.append(html('th', i ? 'num' : '', x))); t.append(h);
    for (const r of rows) { const tr = html('tr'); r.forEach((x, i) => tr.append(html('td', i ? 'num' : '', x))); t.append(tr); }
    const s = html('div', 'scroll'); s.append(t); d.append(html('summary', '', Lang.t('grown.numbers')), s);
    return d;
  }

  const H = 210, TOP = 18, LEFT = 44, BOTTOM = 44;
  const y = p => TOP + (H - TOP) * (1 - p);
  function frame(width, label, goal) {
    const s = svg('svg', { viewBox: `0 0 ${width} ${H + BOTTOM}`, role: 'group', 'aria-label': label });
    for (const p of [0, .5, 1]) { s.append(svg('line', { class: 'grid', x1: LEFT, x2: width, y1: y(p), y2: y(p) }), svg('text', { x: LEFT - 8, y: y(p) + 4, 'text-anchor': 'end' }, percent(p))); }
    return { s, goal: () => { if (!goal) return; s.append(svg('line', { class: 'goal', x1: LEFT, x2: width, y1: y(goal), y2: y(goal) }), svg('text', { x: width, y: y(goal) - 6, 'text-anchor': 'end' }, Lang.t('grown.goal'))); } };
  }

  /* Columns: the percentage of right answers in every group. The thin line shows where the real value probably is.
     series: [{ by, name, bins: [{ n, right }] }], groups: [label under the columns] */
  function columns(box, { series, groups, unit, label, goal }) {
    const width = Math.max(300, box.clientWidth), { s, goal: drawGoal } = frame(width, label, goal);
    const room = width - LEFT - (goal ? 56 : 0), slot = room / groups.length, w = Math.min(24, (slot - 8) / series.length - 2);
    let free = -Infinity;                                            // where the last label under the columns ends
    groups.forEach((g, i) => {
      const mid = LEFT + slot * (i + .5), full = series.map(x => ({ ...x, b: x.bins[i] })).filter(x => x.b.n);
      const half = g.length * 4 + 3;
      if (mid - half >= free) { free = mid + half; s.append(svg('text', { x: mid, y: H + 21, 'text-anchor': 'middle' }, g)); }
      if (!full.length) return;
      full.forEach((x, k) => {
        const p = x.b.right / x.b.n, x0 = mid - (full.length * (w + 2) - 2) / 2 + k * (w + 2), top = y(p), h = H - top, r = Math.min(4, h);
        s.append(svg('path', { d: `M${x0},${H}v${-(h - r)}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}v${h - r}z`, fill: colour(x.by) }));
        const [lo, hi] = Analysis.range(x.b.right, x.b.n), c = x0 + w / 2;
        s.append(svg('path', { class: 'err', fill: 'none', d: `M${c},${y(lo)}V${y(hi)}M${c - 3},${y(lo)}h6M${c - 3},${y(hi)}h6` }));
      });
      const hit = svg('rect', { class: 'hit', x: mid - slot / 2, y: 0, width: slot, height: H });
      withTip(hit, `${g} ${unit}`, full.map(x => ({ by: x.by, value: percent(x.b.right / x.b.n), label: Lang.t('grown.right-of', { side: x.name, right: x.b.right, n: x.b.n }) })));
      s.append(hit);
    });
    s.append(svg('text', { x: LEFT + room / 2, y: H + 40, 'text-anchor': 'middle' }, unit));
    drawGoal();
    box.replaceChildren(legend(series), s, numbers([unit, ...series.flatMap(x => [x.name, 'giuste'])],
      groups.map((g, i) => [g, ...series.flatMap(x => x.bins[i].n ? [percent(x.bins[i].right / x.bins[i].n), Lang.t('grown.of', x.bins[i])] : ['–', '–'])])));
  }

  /* Lines over the days. series: [{ by, name, points: [{ day: '2026-12-25', n, right }] }] */
  function lines(box, { series, label, dayName }) {
    const width = Math.max(300, box.clientWidth), { s } = frame(width, label);
    const at = day => Date.parse(`${day}T12:00:00Z`), days = [...new Set(series.flatMap(x => x.points.map(p => p.day)))].sort();
    const first = at(days[0]), last = at(days.at(-1)), pad = 22;
    const x = day => last === first ? LEFT + (width - LEFT) / 2 : LEFT + pad + (width - LEFT - 2 * pad) * (at(day) - first) / (last - first);
    let free = -Infinity;
    days.forEach((d, i) => { const w = 52, here = x(d); if (here - w / 2 < free || (i < days.length - 1 && here + w > x(days.at(-1)))) return; free = here + w / 2; s.append(svg('text', { x: here, y: H + 21, 'text-anchor': 'middle' }, dayName(d))); });
    for (const l of series) {
      s.append(svg('polyline', { points: l.points.map(p => `${x(p.day)},${y(p.right / p.n)}`).join(' '), fill: 'none', stroke: colour(l.by), 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      for (const p of l.points) s.append(svg('circle', { cx: x(p.day), cy: y(p.right / p.n), r: 4.5, fill: colour(l.by), stroke: 'var(--card)', 'stroke-width': 2 }));
    }
    days.forEach((d, i) => {
      const from = i ? (x(days[i - 1]) + x(d)) / 2 : LEFT, to = i < days.length - 1 ? (x(d) + x(days[i + 1])) / 2 : width, hit = svg('rect', { class: 'hit', x: from, y: 0, width: to - from, height: H });
      withTip(hit, dayName(d, true), series.flatMap(l => l.points.filter(p => p.day === d).map(p => ({ by: l.by, value: percent(p.right / p.n), label: Lang.t('grown.right-of', { side: l.name, right: p.right, n: p.n }) }))));
      s.append(hit);
    });
    box.replaceChildren(legend(series), s, numbers([Lang.t('grown.day'), ...series.flatMap(l => [l.name, Lang.t('grown.right')])],
      days.map(d => [dayName(d, true), ...series.flatMap(l => { const p = l.points.find(q => q.day === d); return p ? [percent(p.right / p.n), Lang.t('grown.of', p)] : ['–', '–']; })])));
  }

  /* Horizontal bars. rows: [{ name, values: [{ by, size (0-1), text, title }] }] */
  function bars(box, { rows, series }) {
    const list = html('div', 'bars');
    for (const r of rows) {
      const b = html('div', 'bar'), v = html('div', 'rows');
      for (const x of r.values) { const row = html('div', 'row'), f = html('div', 'fill'); f.style.width = `calc(${x.size * 100}% - ${x.size * 130}px)`; f.style.setProperty('--c', colour(x.by)); row.append(f, html('span', '', x.text)); v.append(row); }
      b.append(html('div', '', r.name), v); list.append(b);
    }
    box.replaceChildren(legend(series), list);
  }

  return { html, percent, columns, lines, bars };
})();
