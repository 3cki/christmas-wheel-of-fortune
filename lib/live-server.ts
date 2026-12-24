import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { loadSession } from "./data";
import { distanceBetweenPlaces } from "./distance";
import {
  type GameCategory,
  type GameSession,
  kindHasQuestions,
  parseCategoryConfig,
} from "./game-types";
import {
  type LiveCommand,
  type LiveRound,
  type LiveSnapshot,
  type LiveState,
  parseLiveState,
} from "./live";
import { translateRandomly } from "./translate";

const { liveStates, participants } = schema;

export async function loadLive(sessionId: string): Promise<LiveSnapshot> {
  const db = getDb();
  const [[row], people] = await Promise.all([
    db.select().from(liveStates).where(eq(liveStates.sessionId, sessionId)),
    db
      .select({ id: participants.id, name: participants.name, gifts: participants.gifts })
      .from(participants)
      .where(eq(participants.sessionId, sessionId))
      .orderBy(asc(participants.createdAt)),
  ]);
  return {
    version: row?.version ?? 0,
    now: Date.now(),
    state: parseLiveState(row?.state),
    participants: people,
  };
}

function randomOf<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/**
 * Changes the state under a row lock, so taps on two screens can't overwrite
 * each other. `change` returns null to leave everything as it is.
 */
async function updateState(
  sessionId: string,
  change: (state: LiveState) => LiveState | null
): Promise<void> {
  await getDb().transaction(async (tx) => {
    await tx.insert(liveStates).values({ sessionId }).onConflictDoNothing();
    const [row] = await tx
      .select()
      .from(liveStates)
      .where(eq(liveStates.sessionId, sessionId))
      .for("update");
    const next = change(parseLiveState(row.state));
    if (!next) return;
    await tx
      .update(liveStates)
      .set({ state: next, version: sql`${liveStates.version} + 1` })
      .where(eq(liveStates.sessionId, sessionId));
  });
}

function updateRound(
  sessionId: string,
  roundId: string,
  change: (round: LiveRound, state: LiveState) => Partial<LiveRound> | null,
  usedQuestionIds?: (state: LiveState, round: LiveRound) => string[]
): Promise<void> {
  return updateState(sessionId, (state) => {
    const { round } = state;
    if (!round || !round.open || round.id !== roundId) return null;
    const changed = change(round, state);
    if (!changed) return null;
    const next = { ...round, ...changed };
    return {
      round: next,
      usedQuestionIds: usedQuestionIds?.(state, next) ?? state.usedQuestionIds,
    };
  });
}

function startRound(session: GameSession): LiveRound | null {
  const enabled = session.categories.filter((c) => c.enabled);
  if (enabled.length === 0) return null;
  return {
    id: crypto.randomUUID(),
    categoryId: randomOf(enabled).id,
    // 60 divides evenly by every allowed sliceRepeat (1 to 6).
    pick: Math.floor(Math.random() * 60),
    startedAt: Date.now(),
    spinMs: session.settings.spinDurationMs,
    open: true,
    step: "intro",
    showAnswer: false,
    questionId: null,
    letter: "",
    translation: null,
    plays: 0,
    places: [null, null],
    distance: null,
    error: "",
  };
}

function pickLetter(category: GameCategory, exclude: string): string {
  const letters = [
    ...(parseCategoryConfig("letter", category.config).letters || "ABCDEFGHIKLMNOPRSTUVWZ"),
  ];
  const others = letters.filter((l) => l !== exclude);
  return randomOf(others.length ? others : letters);
}

/** A random question, without repeats until the category's pool runs out. */
function pickQuestion(
  session: GameSession,
  categoryId: string,
  used: string[],
  currentId: string | null
): string | null {
  const all = session.questions.filter((q) => q.categoryId === categoryId).map((q) => q.id);
  if (all.length === 0) return null;
  const others = all.filter((id) => id !== currentId);
  const fresh = others.filter((id) => !used.includes(id));
  return randomOf(fresh.length ? fresh : others.length ? others : all);
}

/** Draws the content of a challenge: the first one, or another one. */
async function drawChallenge(session: GameSession, roundId: string, another: boolean) {
  const { state } = await loadLive(session.id);
  const category = session.categories.find((c) => c.id === state.round?.categoryId);
  if (!category || state.round?.id !== roundId) return;

  // Google is called before the row lock is taken.
  let translated: Partial<LiveRound> = {};
  if (category.kind === "translate") {
    try {
      translated = {
        translation: await translateRandomly(
          parseCategoryConfig("translate", category.config),
          state.round.translation?.langKey
        ),
        error: "",
      };
    } catch (error) {
      console.error("Translation Error:", error);
      translated = { translation: null, error: "Die Übersetzung konnte nicht geladen werden." };
    }
  }

  await updateRound(
    session.id,
    roundId,
    (round, current) => {
      if (round.step !== (another ? "challenge" : "intro")) return null;
      const base = { step: "challenge", showAnswer: false } as const;
      switch (category.kind) {
        case "letter":
          return { ...base, letter: pickLetter(category, round.letter) };
        case "photo":
        case "question":
          return {
            ...base,
            questionId: pickQuestion(
              session,
              category.id,
              current.usedQuestionIds,
              round.questionId
            ),
          };
        case "translate":
          return { ...base, ...translated };
        case "distance":
          return { ...base, places: [null, null], distance: null, error: "" };
        default:
          return base;
      }
    },
    (current, round) => {
      if (!kindHasQuestions(category.kind) || !round.questionId) return current.usedQuestionIds;
      const own = new Set(
        session.questions.filter((q) => q.categoryId === category.id).map((q) => q.id)
      );
      // Pool used up: start this category over.
      const exhausted = [...own].every((id) => current.usedQuestionIds.includes(id));
      const used = exhausted
        ? current.usedQuestionIds.filter((id) => !own.has(id))
        : current.usedQuestionIds;
      return [...used, round.questionId];
    }
  );
}

async function setPlace(
  sessionId: string,
  command: Extract<LiveCommand, { type: "place" }>
): Promise<void> {
  let places: LiveRound["places"] | undefined;
  await updateRound(sessionId, command.roundId, (round) => {
    places = [...round.places];
    places[command.slot] = command.place;
    return { places, distance: null, showAnswer: false, error: "" };
  });
  const [from, to] = places ?? [];
  if (!from || !to) return;

  let result: Partial<LiveRound>;
  try {
    result = { distance: await distanceBetweenPlaces(from.id, to.id) };
  } catch (error) {
    console.error("Distance calculation error:", error);
    result = { error: "Die Entfernung konnte nicht berechnet werden." };
  }
  await updateRound(sessionId, command.roundId, (round) =>
    // Someone may have picked another place in the meantime.
    round.places[0]?.id === from.id && round.places[1]?.id === to.id ? result : null
  );
}

/** Runs a command. Commands that no longer fit the state are ignored. */
export async function runCommand(sessionId: string, command: LiveCommand): Promise<void> {
  const db = getDb();
  switch (command.type) {
    case "spin": {
      const session = await loadSession(sessionId);
      const round = session && startRound(session);
      if (!round) return;
      return updateState(sessionId, (state) =>
        state.round?.open ? null : { ...state, round }
      );
    }
    case "challenge":
    case "another": {
      const session = await loadSession(sessionId);
      if (session) await drawChallenge(session, command.roundId, command.type === "another");
      return;
    }
    case "reveal":
      return updateRound(sessionId, command.roundId, () => ({ showAnswer: true }));
    case "play":
      return updateRound(sessionId, command.roundId, (round) =>
        round.translation ? { plays: round.plays + 1 } : null
      );
    case "place":
      return setPlace(sessionId, command);
    case "close":
      return updateRound(sessionId, command.roundId, () => ({ open: false }));
    case "addParticipant":
      await db
        .insert(participants)
        .values({ id: command.id, sessionId, name: command.name })
        .onConflictDoNothing();
      return;
    case "changeGifts":
      await db
        .update(participants)
        .set({ gifts: sql`${participants.gifts} + ${command.delta}` })
        .where(and(eq(participants.id, command.id), eq(participants.sessionId, sessionId)));
      return;
    case "removeParticipant":
      await db
        .delete(participants)
        .where(and(eq(participants.id, command.id), eq(participants.sessionId, sessionId)));
      return;
  }
}
