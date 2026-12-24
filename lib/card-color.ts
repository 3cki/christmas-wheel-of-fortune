/** A little darker than chosen, so that white text on it stays readable. */
export function cardColor(color: string): string {
  return `color-mix(in oklab, ${color} 85%, black)`;
}

/** The present rounds aren't a category, so they have a colour of their own. */
export const PRESENT_COLOR = "#b3263a";
