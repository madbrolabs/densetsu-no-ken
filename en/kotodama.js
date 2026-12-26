(() => {
  'use strict';

  const SIZE = 320;
  const KANA_SECONDS = 0.159;
  const TAU = Math.PI * 2;
  const SVG = 'http://www.w3.org/2000/svg';
  const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
  const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

  function arc(radius, x = 160, y = 160, from = -Math.PI / 2, sweep = TAU, steps = 80) {
    return Array.from({ length: steps + 1 }, (_, i) => {
      const a = from + sweep * i / steps;
      return [x + radius * Math.cos(a), y + radius * Math.sin(a)];
    });
  }

  function polygon(vertices, radius, stride = 1, x = 160, y = 160, from = -Math.PI / 2) {
    return arc(radius, x, y, from, TAU * stride, vertices);
  }

  function spiral() {
    return Array.from({ length: 111 }, (_, i) => {
      const a = i / 110 * TAU * 1.7 - Math.PI / 2;
      const r = 12 + i / 110 * 105;
      return [160 + Math.cos(a) * r, 160 + Math.sin(a) * r];
    });
  }

  function petalRing() {
    return Array.from({ length: 6 }, (_, i) => {
      const angle = i * TAU / 6 - Math.PI / 2;
      return arc(48, 160 + 48 * Math.cos(angle), 160 + 48 * Math.sin(angle), angle);
    });
  }

  function runes() {
    return Array.from({ length: 8 }, (_, i) => {
      const angle = i * TAU / 8;
      const template = i % 2 === 0 ? [[-6, 9], [-6, -9], [7, -2], [-6, 4]] : [[-7, 8], [0, -9], [7, 8], [-7, 8]];
      return template.map(([x, y]) => {
        const r = y - 108;
        return [160 + x * Math.cos(angle) - r * Math.sin(angle), 160 + x * Math.sin(angle) + r * Math.cos(angle)];
      });
    });
  }

  function makeLine(points) {
    const ends = [0];
    for (let i = 1; i < points.length; i += 1) ends.push(ends[i - 1] + distance(points[i - 1], points[i]));
    return { points, ends, length: ends.at(-1) };
  }

  function makeShape(id, name, difficulty, strokes) {
    return Object.freeze({ id, name, difficulty, strokes: Object.freeze(strokes.map(stroke => Object.freeze(stroke.map(Object.freeze)))) });
  }

  const shapes = Object.freeze([
    makeShape('ring', 'Ring of Lamps', 1, [arc(112)]),
    makeShape('triangle', 'Three Foundations', 1, [polygon(3, 121)]),
    makeShape('diamond', 'Crystal Diamond', 1, [polygon(4, 115)]),
    makeShape('square-ring', 'Round and Square Gate', 2, [arc(113), polygon(4, 97, 1, 160, 160, -Math.PI * 0.75)]),
    makeShape('pentagram', 'Five Sparks', 2, [polygon(5, 117, 2)]),
    makeShape('spiral', 'Wind Spiral', 2, [spiral()]),
    makeShape('hexagram', 'Six Stars', 3, [polygon(3, 112), polygon(3, 112, 1, 160, 160, Math.PI / 2)]),
    makeShape('crescent', 'Moonlit Star', 3, [
      [...arc(86, 127, 161, -Math.PI / 3, -4 * Math.PI / 3, 56), ...arc(86, 213, 161, 2 * Math.PI / 3, Math.PI * 2 / 3, 30).slice(1)],
      polygon(5, 33, 2, 241, 128),
    ]),
    makeShape('octagon', 'Key of Eight Ways', 3, [polygon(8, 113), [[160, 77], [160, 243]], [[77, 160], [243, 160]]]),
    makeShape('double-ring', 'Twin Engraved Rings', 4, [arc(123), arc(86), polygon(4, 62), ...runes().filter((_, i) => i % 2 === 0)]),
    makeShape('flower', 'Double Bloom', 4, [arc(115), ...petalRing()]),
    makeShape('heptagram', 'Seven Signposts', 4, [arc(120), polygon(7, 99, 3)]),
    makeShape('runes', 'Ring of Eight Seals', 5, [arc(82), arc(125), ...runes()]),
    makeShape('eclipse', 'Eclipse Crown', 5, [arc(122), arc(72, 136, 160), arc(72, 184, 160), polygon(5, 42, 2)]),
    makeShape('gate', 'Gate of the Zenith', 5, [arc(124), polygon(8, 107), polygon(7, 81, 2), ...runes().filter((_, i) => i % 2 === 0)]),
  ]);

  function chooseShape(difficulty, previousId) {
    const stars = clamp(Math.round(Number(difficulty) || 1), 1, 5);
    const choices = shapes.filter(shape => shape.difficulty === stars && shape.id !== previousId);
    return choices[Math.floor(Math.random() * choices.length)];
  }

  function pointAt(line, fraction) {
    const target = clamp(fraction) * line.length;
    const index = line.ends.findIndex((end, i) => i > 0 && end >= target);
    const segment = index < 0 ? line.ends.length - 1 : index;
    const length = line.ends[segment] - line.ends[segment - 1];
    return lerp(line.points[segment - 1], line.points[segment], length ? (target - line.ends[segment - 1]) / length : 0);
  }

  function scoreTrace(shape, strokes) {
    const ink = strokes.map(stroke => stroke.filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])))
      .filter(stroke => stroke.length >= 2).map(makeLine).filter(line => line.length >= 3);
    let weightedScore = 0;
    let expectedLength = 0;
    let extraLength = 0;
    shape.strokes.forEach((stroke, i) => {
      const guide = makeLine(stroke);
      expectedLength += guide.length;
      const actual = ink[i];
      if (!actual) return;
      let similarity = 0;
      for (let j = 0; j <= 40; j += 1) {
        const fraction = j / 40;
        const error = distance(pointAt(guide, fraction), pointAt(actual, fraction));
        similarity += 1 - clamp((error - 3) / 35);
      }
      const lengthMatch = Math.min(guide.length, actual.length) / Math.max(guide.length, actual.length);
      weightedScore += guide.length * (similarity / 41) * lengthMatch;
    });
    for (const line of ink.slice(shape.strokes.length)) extraLength += line.length;
    return Math.round(100 * weightedScore / (expectedLength + extraLength));
  }

  const kanaOnly = text => (String(text ?? '').normalize('NFKC').match(/[ぁ-ゖァ-ヺー]/gu) || []);
  const countKana = text => kanaOnly(text).length;
  function guideDuration(kana, factor = 1.5) {
    const count = typeof kana === 'number' ? kana : countKana(kana);
    return Math.max(0, count) * KANA_SECONDS * factor;
  }

  function svgNode(document, tag, attributes) {
    const node = document.createElementNS(SVG, tag);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    return node;
  }

  const pathData = points => points.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');

  function renderShape(svg, shape) {
    svg.setAttribute('viewBox', `0 0 ${SIZE} ${SIZE}`);
    const paths = shape.strokes.map(stroke => svgNode(svg.ownerDocument, 'path', {
      d: pathData(stroke), fill: 'none', stroke: '#82c3bd', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    }));
    svg.replaceChildren(...paths);
    return paths;
  }

  function traceFraction(line, point, inkFraction) {
    let best = { error: Infinity, fraction: 0, rank: Infinity };
    for (let i = 1; i < line.points.length; i += 1) {
      const a = line.points[i - 1];
      const b = line.points[i];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      if (!dx && !dy) continue;
      const t = clamp(((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / (dx * dx + dy * dy));
      const fraction = (line.ends[i - 1] + t * (line.ends[i] - line.ends[i - 1])) / line.length;
      const error = distance(point, lerp(a, b, t));
      const rank = error + 14 * Math.abs(fraction - inkFraction);
      if (rank < best.rank) best = { error, fraction, rank };
    }
    return best;
  }

  const timingHints = {
    steady: ['', '#9ffff0'],
    behind: ['Catch up with the light, gently', '#ffce8c'],
    ahead: ['Wait for the light', '#c9abff'],
    off: ['Stay close to the line of light', '#ffce8c'],
  };

  function createGuide(svg, { shape, kana, factor = 1.5, onUpdate = () => {} }) {
    const paths = renderShape(svg, shape);
    const doc = svg.ownerDocument;
    const lines = shape.strokes.map(makeLine);
    const total = lines.reduce((sum, line) => sum + line.length, 0);
    let used = 0;
    const cuts = lines.map(line => (used += line.length) / total);
    const duration = guideDuration(kana, factor);
    const ink = svgNode(doc, 'path', { fill: 'none', stroke: '#f4d49a', 'stroke-opacity': 0.85, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    const arrow = svgNode(doc, 'path', { fill: '#d0fff7' });
    const next = svgNode(doc, 'circle', { r: 7, fill: '#9ffff0', opacity: 0.38 });
    const start = svgNode(doc, 'circle', { r: 8, fill: '#f3d399', stroke: '#fff1c5', 'stroke-width': 2, style: 'filter: drop-shadow(0 0 5px #ffce8c)' });
    const label = svgNode(doc, 'text', {
      'font-size': 13, 'font-weight': 700, fill: '#fff2cf', stroke: '#0c171b', 'stroke-width': 4, 'paint-order': 'stroke',
    });
    label.textContent = 'Start here';
    const dot = svgNode(doc, 'circle', { r: 5.5, stroke: '#fff', 'stroke-width': 1.2, style: 'filter: drop-shadow(0 0 5px #a7fff0)' });
    svg.append(next, ink, start, label, arrow, dot);

    let startedAt = null;
    let animation = null;
    let traced = [];
    let finger = null;
    let state;
    let finished = false;

    function render(progress, running) {
      const index = cuts.findIndex(cut => cut > progress);
      const current = index < 0 ? lines.length - 1 : index;
      const base = cuts[current - 1] || 0;
      const span = cuts[current] - base;
      const fraction = (progress - base) / span;
      const line = lines[current];
      paths.forEach((path, i) => {
        path.setAttribute('stroke-opacity', i === current ? 1 : 0.24);
        path.setAttribute('stroke-width', i === current ? 3 : 2);
      });

      const move = (node, [x, y]) => { node.setAttribute('cx', x); node.setAttribute('cy', y); };
      const origin = line.points[0];
      move(start, origin);
      label.setAttribute('x', clamp(origin[0] + 11, 7, 258));
      label.setAttribute('y', clamp(origin[1] - 10, 17, 310));
      const [x, y] = pointAt(line, Math.min(0.40, 25 / line.length));
      const before = pointAt(line, Math.min(0.28, 18 / line.length));
      const angle = Math.atan2(y - before[1], x - before[0]) * 180 / Math.PI;
      arrow.setAttribute('d', 'M 8 0 L -5 -5 L -2 0 L -5 5 Z');
      arrow.setAttribute('transform', `translate(${x} ${y}) rotate(${angle})`);
      next.setAttribute('visibility', lines[current + 1] ? 'visible' : 'hidden');
      if (lines[current + 1]) move(next, lines[current + 1].points[0]);

      let timing = 'steady';
      if (running && finger && lines[finger.index]) {
        const own = lines[finger.index];
        const position = traceFraction(own, finger.point, clamp(finger.length / own.length));
        const elapsed = duration * progress;
        const fingerTime = duration * ((cuts[finger.index - 1] || 0) + position.fraction * own.length / total);
        const tolerance = clamp(duration * 0.12, 0.22, 0.75);
        if (position.error > 35) timing = 'off';
        else if (fingerTime < elapsed - tolerance) timing = 'behind';
        else if (fingerTime > elapsed + tolerance) timing = 'ahead';
      }

      move(dot, pointAt(line, fraction));
      dot.setAttribute('fill', timingHints[timing][1]);
      svg.dataset.timing = timing;
      state = { progress, stroke: current + 1, strokes: lines.length, running, finished, timing, hint: timingHints[timing][0] };
      onUpdate(state);
    }

    function tick(now) {
      const progress = duration ? clamp((now - startedAt) / (duration * 1000)) : 1;
      finished = progress === 1;
      render(progress, !finished);
      animation = finished ? null : requestAnimationFrame(tick);
    }

    function stop() {
      if (animation !== null) cancelAnimationFrame(animation);
      animation = null;
      render(state?.progress || 0, false);
    }

    function startGuide() {
      stop();
      traced = [];
      finger = null;
      ink.removeAttribute('d');
      finished = false;
      startedAt = performance.now();
      render(0, true);
      animation = requestAnimationFrame(tick);
    }

    function setTrace(strokes, isDrawing = false) {
      traced = strokes;
      ink.setAttribute('d', strokes.map(pathData).join(' '));
      const line = strokes.at(-1);
      finger = isDrawing && line?.length ? { index: strokes.length - 1, point: line.at(-1), length: makeLine(line).length } : null;
    }

    render(0, false);
    return { duration, start: startGuide, stop, setTrace, getState: () => ({ ...state }), score: () => scoreTrace(shape, traced) };
  }

  const labels = Object.freeze({ strong: 'strong', weak: 'soft', rise: 'rising', slow: 'slow', fast: 'fast' });

  function autoMarks(kana) {
    const chars = kanaOnly(kana);
    const n = chars.length;
    if (!n) return [];
    const patterns = [
      { name: 'Opening', voice: 'weak', pace: 'fast' },
      { name: 'Build-up', voice: 'strong', pace: 'slow' },
      { name: 'Back to normal', voice: 'normal', pace: 'normal' },
      { name: 'Finish', voice: 'strong', pace: 'slow' },
    ];
    if (n < 4) {
      const short = n === 1 ? [patterns[3]] : [patterns[0], ...(n === 3 ? [patterns[2]] : []), patterns[3]];
      return short.map((pattern, i) => ({ ...pattern, text: chars[i] }));
    }
    const cuts = [0];
    [0.30, 0.54, 0.73].forEach((fraction, i) => cuts.push(clamp(Math.round(n * fraction), cuts[i] + 1, n - 3 + i)));
    cuts.push(n);
    return patterns.map((pattern, i) => ({ ...pattern, text: chars.slice(cuts[i], cuts[i + 1]).join('') }));
  }

  function renderChant(container, sections) {
    const document = container.ownerDocument;
    const nodes = sections.map(section => {
      const group = document.createElement('span');
      group.className = 'kd-section';
      group.style.cssText = 'display:inline-block; max-width:100%; margin:0 .65em .45em 0; vertical-align:top;';
      group.dataset.voice = section.voice || 'normal';
      group.dataset.pace = section.pace || 'normal';
      const marks = document.createElement('span');
      marks.className = 'kd-marks';
      marks.style.cssText = 'display:block; min-height:1.5em; font-size:.68em; font-weight:700;';
      if (section.voice === 'rise' || section.rise) {
        const symbol = document.createElement('span');
        symbol.className = 'kd-rise';
        symbol.textContent = '＜';
        symbol.setAttribute('aria-label', labels.rise);
        symbol.title = labels.rise;
        marks.append(symbol);
      }
      const markText = [section.voice !== 'rise' && labels[section.voice], labels[section.pace]].filter(Boolean);
      if (markText.length) marks.append(markText.join(' · '));
      marks.append(document.createTextNode('\u200b'));
      const words = document.createElement('span');
      words.className = 'kd-words';
      words.textContent = section.text;
      if (section.voice === 'strong') words.style.cssText = 'color:var(--kd-strong,#f8d291);font-weight:800;font-size:1.1em;';
      if (section.voice === 'weak') words.style.cssText = 'color:var(--kd-weak,#a6bccc);font-size:.93em;';
      if (section.voice === 'rise' || section.rise) marks.style.color = 'var(--kd-strong,#f8d291)';
      if (section.pace === 'slow' || section.pace === 'fast') {
        words.style.textDecoration = `underline ${section.pace === 'slow' ? 'solid' : 'dotted'}`;
        words.style.textUnderlineOffset = '0.26em';
      }
      group.append(marks, words);
      return group;
    });
    container.replaceChildren(...nodes);
  }

  window.Kotodama = Object.freeze({
    SIZE, KANA_SECONDS, shapes, chooseShape, countKana, guideDuration, renderShape, createGuide, scoreTrace,
    autoMarks, renderChant,
  });
})();
