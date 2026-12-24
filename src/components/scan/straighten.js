/** Corners are fractions of the photo, clockwise from the top left. */
export const FULL_FRAME = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }];

export const isFullFrame = (corners) =>
  corners.every((c, i) => c.x === FULL_FRAME[i].x && c.y === FULL_FRAME[i].y);

/** Corners after the photo is turned 90 degrees clockwise. */
export const turnCorners = (corners) => {
  const turned = corners.map(({ x, y }) => ({ x: 1 - y, y: x }));
  return [turned[3], turned[0], turned[1], turned[2]];
};

/** False when the shape is folded or crosses itself, which can't be straightened. */
export function isValidShape(corners) {
  return corners.every((a, i) => {
    const b = corners[(i + 1) % 4];
    const c = corners[(i + 2) % 4];
    return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) > 0.001;
  });
}

/** The straightened page's size: the longer of each pair of facing edges. */
export function outputSize(quad) {
  const edge = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  return {
    width: Math.max(1, Math.round(Math.max(edge(quad[0], quad[1]), edge(quad[3], quad[2])))),
    height: Math.max(1, Math.round(Math.max(edge(quad[0], quad[3]), edge(quad[1], quad[2])))),
  };
}

/** Maps (u, v) in the unit square onto the quad, with perspective. */
export function squareToQuad([p0, p1, p2, p3]) {
  const sx = p0.x - p1.x + p2.x - p3.x;
  const sy = p0.y - p1.y + p2.y - p3.y;
  const dx1 = p1.x - p2.x;
  const dx2 = p3.x - p2.x;
  const dy1 = p1.y - p2.y;
  const dy2 = p3.y - p2.y;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / det;
  const h = (dx1 * sy - sx * dy1) / det;
  return {
    a: p1.x - p0.x + g * p1.x, b: p3.x - p0.x + h * p3.x, c: p0.x,
    d: p1.y - p0.y + g * p1.y, e: p3.y - p0.y + h * p3.y, f: p0.y,
    g, h,
  };
}

/** Pulls the quad (in pixels) out of an RGBA picture into a flat rectangle. */
export function straighten({ data, width, height }, quad) {
  const out = outputSize(quad);
  const pixels = new Uint8ClampedArray(out.width * out.height * 4);
  const m = squareToQuad(quad);
  for (let y = 0, o = 0; y < out.height; y++) {
    const v = (y + 0.5) / out.height;
    for (let x = 0; x < out.width; x++, o += 4) {
      const u = (x + 0.5) / out.width;
      const w = m.g * u + m.h * v + 1;
      const px = Math.min(width - 1, Math.max(0, (m.a * u + m.b * v + m.c) / w - 0.5));
      const py = Math.min(height - 1, Math.max(0, (m.d * u + m.e * v + m.f) / w - 0.5));
      const x0 = Math.floor(px);
      const y0 = Math.floor(py);
      const fx = px - x0;
      const fy = py - y0;
      const i00 = (y0 * width + x0) * 4;
      const i10 = x0 + 1 < width ? i00 + 4 : i00;
      const down = y0 + 1 < height ? width * 4 : 0;
      for (let c = 0; c < 3; c++) {
        const top = data[i00 + c] * (1 - fx) + data[i10 + c] * fx;
        const bottom = data[i00 + down + c] * (1 - fx) + data[i10 + down + c] * fx;
        pixels[o + c] = top * (1 - fy) + bottom * fy;
      }
      pixels[o + 3] = 255;
    }
  }
  return { data: pixels, ...out };
}

const CELL = 32;

/**
 * Black ink on white paper, in place. Each small area is measured against its
 * own paper brightness, so a shadow across the page fades out too.
 */
export function cleanUp({ data, width, height }) {
  const cols = Math.ceil(width / CELL);
  const rows = Math.ceil(height / CELL);
  const brightest = new Float32Array(cols * rows);
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i += 4) {
      const grey = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      data[i] = grey;
      const cell = Math.floor(y / CELL) * cols + Math.floor(x / CELL);
      if (grey > brightest[cell]) brightest[cell] = grey;
    }
  }
  // Borrow from the neighbours, so a cell full of ink still finds its paper.
  const paper = brightest.map((_, i) => {
    let best = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = (i % cols) + dx;
      const y = Math.floor(i / cols) + dy;
      if (x >= 0 && x < cols && y >= 0 && y < rows) best = Math.max(best, brightest[y * cols + x]);
    }
    return Math.max(best, 40);
  });

  const clamp = (value, max) => Math.min(max, Math.max(0, value));
  for (let y = 0, i = 0; y < height; y++) {
    const cy = clamp((y + 0.5) / CELL - 0.5, rows - 1);
    const y0 = Math.floor(cy);
    const y1 = Math.min(rows - 1, y0 + 1);
    for (let x = 0; x < width; x++, i += 4) {
      const cx = clamp((x + 0.5) / CELL - 0.5, cols - 1);
      const x0 = Math.floor(cx);
      const x1 = Math.min(cols - 1, x0 + 1);
      const top = paper[y0 * cols + x0] * (1 - cx + x0) + paper[y0 * cols + x1] * (cx - x0);
      const bottom = paper[y1 * cols + x0] * (1 - cx + x0) + paper[y1 * cols + x1] * (cx - x0);
      const share = data[i] / (top * (1 - cy + y0) + bottom * (cy - y0));
      // Under 35% of the paper's brightness is ink, over 85% is paper.
      data[i] = data[i + 1] = data[i + 2] = ((share - 0.35) / 0.5) * 255;
    }
  }
}
