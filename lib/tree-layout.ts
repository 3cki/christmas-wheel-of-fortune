// Where the baubles hang on the Christmas tree, in SVG units.

export const TREE = { width: 1000, top: 80, bottom: 810 } as const;

/** The tree's half width grows about this much per unit of height. */
const SLOPE = 0.53;
const FIRST_ROW = 215;
const MAX_RADIUS = 84;
/** Average glyph width of the bold label font, relative to its size. */
const GLYPH = 0.6;
/** Longer words are broken in two, or they would be too small to read. */
const MAX_WORD = 13;

export interface Bauble {
  x: number;
  y: number;
  r: number;
}

/** Rows that grow by one from top to bottom, minus one row if there are too many. */
export function treeRows(count: number): number[] {
  const rows: number[] = [];
  let total = 0;
  while (total < count) {
    rows.push(rows.length + 1);
    total += rows.length;
  }
  return rows.filter((size) => size !== total - count);
}

export function layoutBaubles(count: number): Bauble[] {
  const rows = treeRows(count);
  const pitch = (TREE.bottom - FIRST_ROW) / rows.length;
  const centers = rows.map((_, i) => FIRST_ROW + pitch * (i + 0.5));
  const halfWidth = (y: number) => (y - TREE.top) * SLOPE;
  // The outer baubles may hang a little over the edge of the tree.
  const r = Math.min(
    MAX_RADIUS,
    pitch * 0.42,
    ...rows.map((size, i) => halfWidth(centers[i]) / (size * 1.15 - 0.3))
  );
  return rows.flatMap((size, i) => {
    const gap = size > 1 ? Math.min(r * 2.7, (2 * (halfWidth(centers[i]) - r * 0.7)) / (size - 1)) : 0;
    return Array.from({ length: size }, (_, k) => ({
      x: TREE.width / 2 + (k - (size - 1) / 2) * gap,
      y: centers[i],
      r,
    }));
  });
}

/** Breaks a label into lines and finds the size at which they fit the bauble. */
export function fitLabel(label: string, r: number): { lines: string[]; fontSize: number } {
  const lines: string[] = [];
  const words = label
    .split(/\s+/)
    .filter(Boolean)
    .flatMap((word) => {
      const half = Math.ceil(word.length / 2);
      return word.length > MAX_WORD ? [`${word.slice(0, half)}-`, word.slice(half)] : [word];
    });
  for (const word of words) {
    const last = lines.at(-1);
    if (last !== undefined && last.length + word.length < 8) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  const longest = Math.max(1, ...lines.map((l) => l.length));
  const fontSize = Math.min(r * 0.34, (r * 1.8) / (longest * GLYPH), (r * 1.4) / (lines.length * 1.1));
  return { lines, fontSize };
}
