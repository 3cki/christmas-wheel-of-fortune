import "server-only";
import { asc, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import {
  CATEGORY_KINDS,
  type CategoryKind,
  type GameSession,
  parseSessionSettings,
  sessionSettingsSchema,
} from "./game-types";
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS, type SeedCategory } from "./seed";

const { settings, sessions, categories, questions, participants } = schema;

export function toKind(value: string): CategoryKind {
  return (CATEGORY_KINDS as readonly string[]).includes(value)
    ? (value as CategoryKind)
    : "instruction";
}

export async function getSetting<T>(key: string): Promise<T | null> {
  const [row] = await getDb().select().from(settings).where(eq(settings.key, key));
  return row ? (row.value as T) : null;
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await getDb()
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value } });
}

export async function getActiveSessionId(): Promise<string | null> {
  const id = await getSetting<string>("activeSessionId");
  if (!id) return null;
  const [row] = await getDb()
    .select({ id: sessions.id })
    .from(sessions)
    .where(eq(sessions.id, id));
  return row?.id ?? null;
}

export interface SessionSummary {
  id: string;
  name: string;
  createdAt: Date;
  categoryCount: number;
  participantCount: number;
}

export async function listSessions(): Promise<SessionSummary[]> {
  const db = getDb();
  return db
    .select({
      id: sessions.id,
      name: sessions.name,
      createdAt: sessions.createdAt,
      categoryCount: sql<number>`(select count(*)::int from ${categories} where ${categories.sessionId} = ${sessions.id})`,
      participantCount: sql<number>`(select count(*)::int from ${participants} where ${participants.sessionId} = ${sessions.id})`,
    })
    .from(sessions)
    .orderBy(asc(sessions.createdAt));
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export async function sessionExists(id: string): Promise<boolean> {
  const [row] = await getDb()
    .select({ id: sessions.id })
    .from(sessions)
    .where(eq(sessions.id, id));
  return Boolean(row);
}

export async function loadSession(id: string): Promise<GameSession | null> {
  if (!isUuid(id)) return null;
  const db = getDb();
  const [session] = await db.select().from(sessions).where(eq(sessions.id, id));
  if (!session) return null;

  const [cats, people] = await Promise.all([
    db
      .select()
      .from(categories)
      .where(eq(categories.sessionId, id))
      .orderBy(asc(categories.position)),
    db
      .select()
      .from(participants)
      .where(eq(participants.sessionId, id))
      .orderBy(asc(participants.createdAt)),
  ]);

  const qs = cats.length
    ? await db
        .select()
        .from(questions)
        .where(inArray(questions.categoryId, cats.map((c) => c.id)))
        .orderBy(asc(questions.position))
    : [];

  return {
    id: session.id,
    name: session.name,
    updatedAt: session.updatedAt.toISOString(),
    settings: parseSessionSettings(session.settings),
    categories: cats.map((c) => ({
      id: c.id,
      kind: toKind(c.kind),
      label: c.label,
      color: c.color,
      description: c.description,
      imageUrl: c.imageUrl,
      enabled: c.enabled,
      config: (c.config ?? {}) as Record<string, unknown>,
    })),
    questions: qs.map((q) => ({
      id: q.id,
      categoryId: q.categoryId,
      prompt: q.prompt,
      imageUrl: q.imageUrl,
      answer: q.answer,
      answerUrl: q.answerUrl,
    })),
    participants: people.map((p) => ({ id: p.id, name: p.name, gifts: Math.max(0, p.gifts) })),
  };
}

export async function loadCategory(categoryId: string) {
  if (!isUuid(categoryId)) return null;
  const [row] = await getDb()
    .select()
    .from(categories)
    .where(eq(categories.id, categoryId));
  return row ?? null;
}

type SessionSource =
  | { type: "template" }
  | { type: "empty" }
  | { type: "copy"; sessionId: string; withParticipants: boolean };

/** Creates a session and its categories in one transaction. */
export async function createSession(name: string, source: SessionSource): Promise<string> {
  let seedSettings: unknown = DEFAULT_SETTINGS;
  let seedCategories: SeedCategory[] = [];
  let seedParticipants: { name: string; gifts: number }[] = [];

  if (source.type === "template") {
    seedCategories = DEFAULT_CATEGORIES;
  } else if (source.type === "copy") {
    const original = await loadSession(source.sessionId);
    if (!original) throw new Error("Session nicht gefunden");
    seedSettings = original.settings;
    seedCategories = original.categories.map((c) => ({
      ...c,
      questions: original.questions
        .filter((q) => q.categoryId === c.id)
        .map(({ prompt, imageUrl, answer, answerUrl }) => ({
          prompt,
          imageUrl,
          answer,
          answerUrl,
        })),
    }));
    if (source.withParticipants) {
      seedParticipants = original.participants.map((p) => ({ name: p.name, gifts: 0 }));
    }
  }

  return getDb().transaction(async (tx) => {
    const [session] = await tx
      .insert(sessions)
      .values({ name, settings: sessionSettingsSchema.parse(seedSettings) })
      .returning({ id: sessions.id });

    for (const [position, seed] of seedCategories.entries()) {
      const [category] = await tx
        .insert(categories)
        .values({
          sessionId: session.id,
          position,
          kind: seed.kind,
          label: seed.label,
          color: seed.color,
          description: seed.description,
          imageUrl: seed.imageUrl,
          enabled: seed.enabled ?? true,
          config: seed.config,
        })
        .returning({ id: categories.id });

      if (seed.questions?.length) {
        await tx.insert(questions).values(
          seed.questions.map((q, i) => ({
            categoryId: category.id,
            position: i,
            prompt: q.prompt ?? "",
            imageUrl: q.imageUrl ?? "",
            answer: q.answer ?? "",
            answerUrl: q.answerUrl ?? "",
          }))
        );
      }
    }

    if (seedParticipants.length) {
      await tx
        .insert(participants)
        .values(seedParticipants.map((p) => ({ ...p, sessionId: session.id })));
    }

    return session.id;
  });
}
