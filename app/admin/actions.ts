"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, asc, eq, inArray, notInArray, sql } from "drizzle-orm";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { getDb, schema } from "@/lib/db";
import { createSession, setSetting } from "@/lib/data";
import {
  CATEGORY_KINDS,
  categoryConfigSchemas,
  kindHasQuestions,
  sessionSettingsSchema,
  type CategoryKind,
} from "@/lib/game-types";
import { newCategoryDefaults } from "@/lib/seed";
import { hexColor, safeUrl, uuid } from "@/lib/validation";

const { sessions, categories, questions, participants } = schema;

function refresh() {
  revalidatePath("/", "layout");
}

function firstError(error: z.ZodError): string {
  const issue = error.issues[0];
  // "questions.2.answerUrl" → "Eintrag 3, answerUrl"
  const where = issue.path
    .map((part, i, all) =>
      typeof part === "number" && all[i - 1] === "questions" ? `Eintrag ${part + 1}` : String(part)
    )
    .filter((part) => part !== "questions")
    .join(", ");
  return where ? `${where}: ${issue.message}` : issue.message;
}

/** Tells the open game screens to load the session's new content. */
async function touchSession(sessionId: string) {
  await getDb()
    .update(sessions)
    .set({ updatedAt: new Date() })
    .where(eq(sessions.id, sessionId));
}

export type ActionResult = { ok: true } | { ok: false; error: string };

// ---------- Sessions ----------

const createSessionInput = z.object({
  name: z.string().trim().min(1, "Name fehlt").max(100),
  source: z.union([
    z.object({ type: z.literal("template") }),
    z.object({ type: z.literal("empty") }),
    z.object({
      type: z.literal("copy"),
      sessionId: uuid,
      withParticipants: z.boolean(),
    }),
  ]),
});

export async function createSessionAction(
  input: z.input<typeof createSessionInput>
): Promise<ActionResult & { id?: string }> {
  await requireAdmin();
  const parsed = createSessionInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  const id = await createSession(parsed.data.name, parsed.data.source);
  refresh();
  return { ok: true, id };
}

export async function deleteSessionAction(id: string): Promise<void> {
  await requireAdmin();
  await getDb().delete(sessions).where(eq(sessions.id, uuid.parse(id)));
  refresh();
}

export async function setActiveSessionAction(id: string | null): Promise<void> {
  await requireAdmin();
  await setSetting("activeSessionId", id === null ? null : uuid.parse(id));
  refresh();
}

const settingsInput = sessionSettingsSchema.extend({
  backgroundFrom: hexColor,
  backgroundTo: hexColor,
  spinImageUrl: safeUrl,
});

export async function saveSessionAction(
  id: string,
  name: string,
  settings: unknown
): Promise<ActionResult> {
  await requireAdmin();
  const parsedName = z.string().trim().min(1, "Name fehlt").max(100).safeParse(name);
  if (!parsedName.success) return { ok: false, error: firstError(parsedName.error) };
  const parsed = settingsInput.safeParse(settings);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };
  await getDb()
    .update(sessions)
    .set({ name: parsedName.data, settings: parsed.data, updatedAt: new Date() })
    .where(eq(sessions.id, uuid.parse(id)));
  refresh();
  return { ok: true };
}

// ---------- Categories ----------

export async function addCategoryAction(sessionId: string, kind: CategoryKind) {
  await requireAdmin();
  const sid = uuid.parse(sessionId);
  const k = z.enum(CATEGORY_KINDS).parse(kind);
  const defaults = newCategoryDefaults(k);
  const db = getDb();
  const [{ next }] = await db
    .select({ next: sql<number>`coalesce(max(${categories.position}) + 1, 0)::int` })
    .from(categories)
    .where(eq(categories.sessionId, sid));
  const [row] = await db
    .insert(categories)
    .values({
      sessionId: sid,
      position: next,
      kind: k,
      label: defaults.label,
      color: defaults.color,
      description: defaults.description,
      imageUrl: defaults.imageUrl,
      config: defaults.config,
    })
    .returning({ id: categories.id });
  await touchSession(sid);
  refresh();
  redirect(`/admin/sessions/${sid}/categories/${row.id}`);
}

export async function deleteCategoryAction(id: string): Promise<void> {
  await requireAdmin();
  const [row] = await getDb()
    .delete(categories)
    .where(eq(categories.id, uuid.parse(id)))
    .returning({ sessionId: categories.sessionId });
  if (row) await touchSession(row.sessionId);
  refresh();
}

export async function setCategoryEnabledAction(id: string, enabled: boolean) {
  await requireAdmin();
  const [row] = await getDb()
    .update(categories)
    .set({ enabled: Boolean(enabled) })
    .where(eq(categories.id, uuid.parse(id)))
    .returning({ sessionId: categories.sessionId });
  if (row) await touchSession(row.sessionId);
  refresh();
}

export async function moveCategoryAction(id: string, direction: -1 | 1) {
  await requireAdmin();
  const db = getDb();
  const [current] = await db
    .select()
    .from(categories)
    .where(eq(categories.id, uuid.parse(id)));
  if (!current) return;
  const siblings = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.sessionId, current.sessionId))
    .orderBy(asc(categories.position));
  const ids = siblings.map((s) => s.id);
  const from = ids.indexOf(current.id);
  const to = from + (direction < 0 ? -1 : 1);
  if (to < 0 || to >= ids.length) return;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  await db.transaction(async (tx) => {
    for (const [position, cid] of ids.entries()) {
      await tx.update(categories).set({ position }).where(eq(categories.id, cid));
    }
  });
  await touchSession(current.sessionId);
  refresh();
}

const questionInput = z.object({
  id: uuid.optional(),
  prompt: z.string().trim().max(1000),
  imageUrl: safeUrl,
  answer: z.string().trim().max(1000),
  answerUrl: safeUrl,
});

const categoryInput = z.object({
  label: z.string().trim().min(1, "Name fehlt").max(60),
  color: hexColor,
  description: z.string().trim().max(2000),
  imageUrl: safeUrl,
  enabled: z.boolean(),
  config: z.unknown(),
  questions: z.array(questionInput).max(500),
});

/** Saves a category and replaces its question list with the one given. */
export async function saveCategoryAction(
  id: string,
  input: z.input<typeof categoryInput>
): Promise<ActionResult & { questionIds?: string[] }> {
  await requireAdmin();
  const cid = uuid.parse(id);
  const parsed = categoryInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstError(parsed.error) };

  const db = getDb();
  const [current] = await db.select().from(categories).where(eq(categories.id, cid));
  if (!current) return { ok: false, error: "Kategorie nicht gefunden" };
  const kind = z.enum(CATEGORY_KINDS).parse(current.kind);

  const config = categoryConfigSchemas[kind].safeParse(parsed.data.config ?? {});
  if (!config.success) return { ok: false, error: firstError(config.error) };

  const { questions: qs, ...fields } = parsed.data;

  const questionIds = await db.transaction(async (tx) => {
    await tx
      .update(categories)
      .set({ ...fields, config: config.data })
      .where(eq(categories.id, cid));

    if (!kindHasQuestions(kind)) return [];

    const keepIds = qs.map((q) => q.id).filter((v): v is string => Boolean(v));
    await tx
      .delete(questions)
      .where(
        keepIds.length
          ? and(eq(questions.categoryId, cid), notInArray(questions.id, keepIds))
          : eq(questions.categoryId, cid)
      );

    const existing = keepIds.length
      ? new Set(
          (
            await tx
              .select({ id: questions.id })
              .from(questions)
              .where(and(eq(questions.categoryId, cid), inArray(questions.id, keepIds)))
          ).map((r) => r.id)
        )
      : new Set<string>();

    const ids: string[] = [];
    for (const [position, q] of qs.entries()) {
      const values = {
        prompt: q.prompt,
        imageUrl: q.imageUrl,
        answer: q.answer,
        answerUrl: q.answerUrl,
        position,
      };
      if (q.id && existing.has(q.id)) {
        await tx.update(questions).set(values).where(eq(questions.id, q.id));
        ids.push(q.id);
      } else {
        const [row] = await tx
          .insert(questions)
          .values({ ...values, categoryId: cid })
          .returning({ id: questions.id });
        ids.push(row.id);
      }
    }
    return ids;
  });

  await touchSession(current.sessionId);
  refresh();
  return { ok: true, questionIds };
}

// ---------- Participants ----------

const participantName = z.string().trim().min(1).max(60);

export async function addParticipantAction(sessionId: string, id: string, name: string) {
  await requireAdmin();
  await getDb()
    .insert(participants)
    .values({
      id: uuid.parse(id),
      sessionId: uuid.parse(sessionId),
      name: participantName.parse(name),
    });
  refresh();
}

export async function updateParticipantAction(id: string, name: string, gifts: number) {
  await requireAdmin();
  await getDb()
    .update(participants)
    .set({
      name: participantName.parse(name),
      gifts: z.number().int().min(-1000).max(1000).parse(gifts),
    })
    .where(eq(participants.id, uuid.parse(id)));
  refresh();
}

export async function removeParticipantAction(id: string) {
  await requireAdmin();
  await getDb().delete(participants).where(eq(participants.id, uuid.parse(id)));
  refresh();
}

export async function resetGiftsAction(sessionId: string) {
  await requireAdmin();
  await getDb()
    .update(participants)
    .set({ gifts: 0 })
    .where(eq(participants.sessionId, uuid.parse(sessionId)));
  refresh();
}
