import "server-only";
import { loadCategory } from "./data";
import { parseCategoryConfig } from "./game-types";

/** The translate settings of a category, or null if it isn't one. */
export async function getTranslateConfig(categoryId: unknown) {
  if (typeof categoryId !== "string") return null;
  const category = await loadCategory(categoryId);
  if (!category || category.kind !== "translate") return null;
  return parseCategoryConfig("translate", category.config);
}
