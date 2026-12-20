import { z } from "zod";

/** Empty, a site-relative path, or an https URL (no javascript: links). */
export const safeUrl = z
  .string()
  .trim()
  .max(2000)
  .refine(
    (v) => v === "" || (v.startsWith("/") && !v.startsWith("//")) || /^https:\/\//i.test(v),
    "Nur https://-Links oder Pfade wie /img/bild.png"
  );

export const hexColor = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Farbe als #rrggbb");

export const uuid = z.string().uuid();
