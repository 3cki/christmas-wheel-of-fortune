import { z } from "zod";

// The drawing of a "draw" round (Montagsmaler): lines on a sheet. The phone
// draws them, the TV shows them.

/** Longer side of the sheet in the units of the points. */
export const SHEET = 1000;

/** The sheet has the shape of the space on the phone it was started on. */
export const sheetSchema = z.object({
  width: z.number().int().min(100).max(SHEET),
  height: z.number().int().min(100).max(SHEET),
});
export type Sheet = z.infer<typeof sheetSchema>;

export function sheetFor(width: number, height: number): Sheet {
  const side = (value: number) =>
    Math.max(100, Math.round((value / Math.max(width, height)) * SHEET));
  return { width: side(width), height: side(height) };
}

/** The largest size with the shape of the sheet, inside a `@container-size`. */
export function sheetStyle({ width, height }: Sheet) {
  return {
    width: `min(100cqw, ${(100 * width) / height}cqh)`,
    height: `min(100cqh, ${(100 * height) / width}cqw)`,
  };
}

export const MAX_STROKES = 1000;
/** Points per line. The phone splits a longer line into several. */
export const MAX_POINTS = 500;

export interface Pen {
  label: string;
  color: string;
  /** In the units of the sheet. */
  width: number;
}

/** Lines store the position in this list, so only add to its end. */
export const PENS: readonly Pen[] = [
  { label: "Schwarz", color: "#1d1d1f", width: 7 },
  { label: "Rot", color: "#d92d3a", width: 7 },
  { label: "Grün", color: "#23874b", width: 7 },
  { label: "Blau", color: "#2467d1", width: 7 },
  { label: "Gelb", color: "#f5b916", width: 7 },
  { label: "Braun", color: "#8a5a33", width: 7 },
  { label: "Radierer", color: "#ffffff", width: 45 },
];
export const ERASER = PENS.length - 1;

export const strokeSchema = z.object({
  /** Tells lines apart when the phone works out what the server lacks. */
  id: z.number().int(),
  pen: z.number().int().min(0).max(ERASER),
  /** x, y, x, y, ... */
  points: z
    .array(z.number().int().min(0).max(SHEET))
    .min(2)
    .max(MAX_POINTS * 2),
});
export type Stroke = z.infer<typeof strokeSchema>;

export const drawingSchema = z.object({
  /** Goes up with every new word, so late lines for the last one are dropped. */
  draw: z.number().int().default(0),
  word: z.string().default(""),
  /** Null until a phone has said which shape it has room for. */
  sheet: sheetSchema.nullable().default(null),
  strokes: z.array(strokeSchema).default([]),
});
export type LiveDrawing = z.infer<typeof drawingSchema>;

export const NO_DRAWING: LiveDrawing = { draw: 0, word: "", sheet: null, strokes: [] };

/**
 * The first line that `next` has and `known` doesn't (or not in full), or null
 * if both are the same. Everything from there on has to be sent.
 */
export function firstChange(known: Stroke[], next: Stroke[]): number | null {
  const shared = Math.min(known.length, next.length);
  for (let i = 0; i < shared; i++) {
    if (known[i].id !== next[i].id || known[i].points.length !== next[i].points.length) return i;
  }
  return known.length === next.length ? null : shared;
}

export function countPoints(strokes: Stroke[]): number {
  return strokes.reduce((sum, s) => sum + s.points.length / 2, 0);
}

/** Paints the sheet, or only the first `limit` points of the drawing. */
export function paintDrawing(
  canvas: HTMLCanvasElement,
  sheet: Sheet,
  strokes: Stroke[],
  limit = Infinity
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const scale = canvas.width / sheet.width;
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.lineCap = "round";
  context.lineJoin = "round";

  let left = limit;
  for (const { pen, points } of strokes) {
    const count = Math.min(points.length / 2, Math.floor(left));
    if (count <= 0) return;
    left -= count;
    context.strokeStyle = PENS[pen].color;
    context.lineWidth = PENS[pen].width;
    context.beginPath();
    context.moveTo(points[0], points[1]);
    // Curves through the middles between the points, so fast lines stay round.
    for (let i = 1; i < count - 1; i++) {
      const [x, y, nextX, nextY] = points.slice(i * 2, i * 2 + 4);
      context.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
    }
    if (count > 1) {
      context.lineTo(points[count * 2 - 2], points[count * 2 - 1]);
      context.stroke();
    } else {
      // A line without a length isn't painted, so a tap needs a dot.
      context.fillStyle = PENS[pen].color;
      context.arc(points[0], points[1], PENS[pen].width / 2, 0, Math.PI * 2);
      context.fill();
    }
  }
}

export const DEFAULT_WORDS = [
  "Adventskalender", "Adventskranz", "Bratapfel", "Christbaumkugel", "Eisbär", "Eiszapfen",
  "Engel", "Gans", "Geschenk", "Glocke", "Glühwein", "Handschuhe", "Kamin", "Kerze",
  "Kirche", "Krippe", "Lebkuchenhaus", "Lichterkette", "Mistelzweig", "Mütze", "Nussknacker",
  "Pinguin", "Plätzchen", "Rakete", "Rentier", "Schal", "Schlitten", "Schlittschuhe",
  "Schneeballschlacht", "Schneeflocke", "Schneemann", "Skifahrer", "Stern", "Stiefel",
  "Tannenbaum", "Weihnachtsmann", "Weihnachtsmarkt", "Wichtel", "Wunschzettel", "Zuckerstange",
];
