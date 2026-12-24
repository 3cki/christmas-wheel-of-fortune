import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { loadSession } from "./data";
import { distanceInMeters } from "./distance";
import { DEFAULT_WORDS, MAX_STROKES, NO_DRAWING } from "./draw";
import {
  type GameCategory,
  type GameSession,
  kindHasQuestions,
  parseCategoryConfig,
} from "./game-types";
import {
  type GeoChoice,
  type GuessCommand,
  type LiveCommand,
  type LiveGeo,
  type LivePlace,
  type LiveRound,
  type LiveSnapshot,
  type LiveState,
  type PublicLook,
  type StartGuessCommand,
  MORE_TIME_MS,
  NO_GEO,
  type NextSpin,
  RANDOM_SPIN,
  TIME_UP_GRACE_MS,
  parseLiveState,
  spinCandidates,
} from "./live";
import * as santa from "./santa";
import { translateRandomly } from "./translate";

const { categories, liveStates, participants, sessions } = schema;

/** The gift count changed by `delta`. Nobody has fewer than 0 presents. */
function giftsPlus(delta: number) {
  return sql<number>`greatest(greatest(${participants.gifts}, 0) + ${delta}::int, 0)`;
}

export async function loadLive(sessionId: string): Promise<LiveSnapshot> {
  const db = getDb();
  const [[row], people, [session]] = await Promise.all([
    db.select().from(liveStates).where(eq(liveStates.sessionId, sessionId)),
    db
      .select({ id: participants.id, name: participants.name, gifts: giftsPlus(0) })
      .from(participants)
      .where(eq(participants.sessionId, sessionId))
      .orderBy(asc(participants.createdAt)),
    db.select({ updatedAt: sessions.updatedAt }).from(sessions).where(eq(sessions.id, sessionId)),
  ]);
  return {
    version: row?.version ?? 0,
    sessionUpdatedAt: session?.updatedAt.toISOString() ?? "",
    now: Date.now(),
    state: parseLiveState(row?.state),
    participants: people,
  };
}

/** What a guest sees. Public: it must not give the place away. */
export async function loadPublicLook(
  sessionId: string,
  participantId: string | null
): Promise<PublicLook> {
  const { now, state, participants: people } = await loadLive(sessionId);
  const look: PublicLook = {
    now,
    players: people.map(({ id, name }) => ({ id, name })),
    round: null,
  };
  const { round } = state;
  if (!round?.open || !round.geo.spot) return look;
  const [category] = await getDb()
    .select({ color: categories.color, config: categories.config })
    .from(categories)
    .where(eq(categories.id, round.categoryId));
  if (!category) return look;
  const { lat, lng, radiusKm } = parseCategoryConfig("geo", category.config);
  const { draw, clocks, limitMs, spot } = round.geo;
  look.round = {
    id: round.id,
    draw,
    spot: { pano: spot.pano, heading: spot.heading },
    // Only their own: a missing one could show who brought the present.
    endsAt: clocks.find((c) => c.participantId === participantId)?.endsAt ?? null,
    isTimed: limitMs > 0,
    showAnswer: round.showAnswer,
    color: category.color,
    area: { lat, lng, radiusKm },
  };
  return look;
}

/**
 * Starts the time of a guest on their own phone, or takes their guess. "notPlaying" is for people who can't win
 * the present that is up. It must not say why: one of them brought it.
 */
export async function guessAsGuest(
  sessionId: string,
  command: GuessCommand | StartGuessCommand
): Promise<"ok" | "closed" | "notPlaying"> {
  const { state, participants: people } = await loadLive(sessionId);
  const { round } = state;
  if (!round?.open || round.id !== command.roundId) return "closed";
  if (round.geo.draw !== command.draw || !round.geo.spot || round.showAnswer) return "closed";
  const ids = people.map((p) => p.id);
  const present = state.santa.phase === "setup" ? null : santa.currentPresent(state.santa);
  const players = present ? santa.contenders(state.santa.presents, present, ids).ids : ids;
  if (!players.includes(command.participantId)) return "notPlaying";
  if (command.type === "startGuess") await startGuess(sessionId, command);
  else if (isTimeUp(round.geo, command.participantId)) return "closed";
  else await setGuess(sessionId, command);
  return "ok";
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
      ...state,
      round: next,
      usedQuestionIds: usedQuestionIds?.(state, next) ?? state.usedQuestionIds,
    };
  });
}

/**
 * Changes the present rounds, and the gift counts with them. While a race or a
 * challenge is running only `duringRound` changes are let through.
 */
async function updateSanta(
  sessionId: string,
  change: (state: santa.SantaState, people: string[]) => santa.SantaChange | null,
  options: { duringRound?: boolean } = {}
): Promise<void> {
  await getDb().transaction(async (tx) => {
    await tx.insert(liveStates).values({ sessionId }).onConflictDoNothing();
    const [row] = await tx
      .select()
      .from(liveStates)
      .where(eq(liveStates.sessionId, sessionId))
      .for("update");
    const state = parseLiveState(row.state);
    if (state.round?.open && !options.duringRound) return;
    const people = await tx
      .select({ id: participants.id })
      .from(participants)
      .where(eq(participants.sessionId, sessionId));
    const changed = change(
      state.santa,
      people.map((p) => p.id)
    );
    if (!changed) return;
    await tx
      .update(liveStates)
      .set({ state: { ...state, santa: changed.santa }, version: sql`${liveStates.version} + 1` })
      .where(eq(liveStates.sessionId, sessionId));
    for (const [id, delta] of Object.entries(changed.gifts ?? {})) {
      await tx
        .update(participants)
        .set({ gifts: giftsPlus(delta) })
        .where(and(eq(participants.id, id), eq(participants.sessionId, sessionId)));
    }
  });
}

/**
 * Closes the round. If a present was played for, someone may have won it.
 * Otherwise the remote asks for the gift counts, unless it was skipped.
 */
function closeRound(sessionId: string, roundId: string): Promise<void> {
  return updateState(sessionId, (state) => {
    const { round } = state;
    if (!round?.open || round.id !== roundId) return null;
    const isPlayed = round.step === "challenge";
    const isForPresent = isPlayed && state.santa.phase === "present";
    return {
      ...state,
      round: { ...round, open: false, asksForGifts: isPlayed && !isForPresent },
      santa: isForPresent ? { ...state.santa, phase: "award" } : state.santa,
    };
  });
}

function finishGifts(sessionId: string, roundId: string): Promise<void> {
  return updateState(sessionId, (state) => {
    const { round } = state;
    if (round?.id !== roundId || !round.asksForGifts) return null;
    return { ...state, round: { ...round, asksForGifts: false } };
  });
}

/** While presents are handed out, only the one that is up can be spun for. */
function canSpin({ round, santa: { phase, ...rest } }: LiveState): boolean {
  if (round?.open) return false;
  if (phase === "present") {
    return santa.currentPresent({ phase, ...rest })?.recipientId === null;
  }
  return phase === "setup" || phase === "done";
}

function startRound(session: GameSession, next: NextSpin): LiveRound | null {
  const candidates = spinCandidates(session.categories, next);
  if (candidates.length === 0) return null;
  return {
    id: crypto.randomUUID(),
    categoryId: randomOf(candidates).id,
    startedAt: Date.now(),
    spinMs: session.settings.spinDurationMs,
    open: true,
    asksForGifts: false,
    step: "intro",
    showAnswer: false,
    questionId: null,
    letter: "",
    translation: null,
    plays: 0,
    places: [null, null],
    distance: null,
    geo: NO_GEO,
    drawing: NO_DRAWING,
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

/** Places and words share the list of used questions, so they need ids of their own. */
const placeId = (category: GameCategory, place: LivePlace) => `${category.id}/${place.name}`;
const wordId = (category: GameCategory, word: string) => `${category.id}/${word}`;

function wordsOf(category: GameCategory): string[] {
  const { words } = parseCategoryConfig("draw", category.config);
  return words.length ? words : DEFAULT_WORDS;
}

function pickWord(category: GameCategory, used: string[], current: string): string {
  const words = wordsOf(category);
  const others = words.filter((w) => w !== current);
  const fresh = others.filter((w) => !used.includes(wordId(category, w)));
  return randomOf(fresh.length ? fresh : others.length ? others : words);
}

/** A random place from the list, without repeats until it runs out. */
function pickPlace(
  category: GameCategory,
  places: LivePlace[],
  used: string[],
  current: (LivePlace | null)[]
): LivePlace {
  const others = places.filter((p) => !current.some((c) => c?.name === p.name));
  const fresh = others.filter((p) => !used.includes(placeId(category, p)));
  return randomOf(fresh.length ? fresh : others.length ? others : places);
}

/** Adds what was drawn. Once the whole pool is used up, it starts over. */
function markUsed(used: string[], pool: string[], id: string | null): string[] {
  const own = new Set(pool);
  if (!id || !own.has(id)) return used;
  const exhausted = pool.every((id) => used.includes(id));
  return [...(exhausted ? used.filter((id) => !own.has(id)) : used), id];
}

/** Where a "geo" round goes, or null for anywhere in the category's area. */
function pickTarget(
  category: GameCategory,
  used: string[],
  current: LivePlace | null,
  choice?: GeoChoice
): LivePlace | null {
  if (choice?.source === "own") return choice.place;
  const { source, places } = parseCategoryConfig("geo", category.config);
  if ((choice?.source ?? source) === "random" || places.length === 0) return null;
  return pickPlace(category, places, used, [current]);
}

/** What a round drew, and the pool it came from, to avoid repeats. */
function drawnFrom(session: GameSession, category: GameCategory, round: LiveRound) {
  if (category.kind === "geo") {
    const { places } = parseCategoryConfig("geo", category.config);
    const { target } = round.geo;
    return { pool: places.map((p) => placeId(category, p)), id: target && placeId(category, target) };
  }
  if (category.kind === "draw") {
    return {
      pool: wordsOf(category).map((w) => wordId(category, w)),
      id: wordId(category, round.drawing.word),
    };
  }
  const own = session.questions.filter((q) => q.categoryId === category.id);
  return {
    pool: kindHasQuestions(category.kind) ? own.map((q) => q.id) : [],
    id: round.questionId,
  };
}

/** Draws the content of a challenge: the first one, or another one. */
async function drawChallenge(
  session: GameSession,
  { type, roundId, geo: choice }: Extract<LiveCommand, { type: "challenge" | "another" }>
) {
  const another = type === "another";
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
          return { ...base, places: [null, null], distance: null };
        case "geo":
          return {
            ...base,
            geo: {
              ...NO_GEO,
              draw: round.geo.draw + 1,
              target: pickTarget(category, current.usedQuestionIds, round.geo.target, choice),
              limitMs: parseCategoryConfig("geo", category.config).timeLimit * 1000,
            },
            error: "",
          };
        case "draw":
          return {
            ...base,
            drawing: {
              ...NO_DRAWING,
              // The same phone is likely to go on.
              sheet: round.drawing.sheet,
              draw: round.drawing.draw + 1,
              word: pickWord(category, current.usedQuestionIds, round.drawing.word),
            },
          };
        default:
          return base;
      }
    },
    (current, round) => {
      const { pool, id } = drawnFrom(session, category, round);
      return markUsed(current.usedQuestionIds, pool, id);
    }
  );
}

/** New places in a "distance" round hide the solution again. */
function withPlaces(places: LiveRound["places"]) {
  const [from, to] = places;
  return {
    places,
    distance: from && to ? distanceInMeters(from, to) : null,
    showAnswer: false,
  };
}

function setPlace(
  sessionId: string,
  command: Extract<LiveCommand, { type: "place" }>
): Promise<void> {
  return updateRound(sessionId, command.roundId, (round) => {
    const places: LiveRound["places"] = [...round.places];
    places[command.slot] = command.place;
    return withPlaces(places);
  });
}

/** Draws places for a "distance" round; a place typed in for the other slot stays. */
async function setRandomPlaces(
  sessionId: string,
  { roundId, slots }: Extract<LiveCommand, { type: "randomPlaces" }>
): Promise<void> {
  const session = await loadSession(sessionId);
  if (!session) return;
  return updateState(sessionId, (state) => {
    const { round } = state;
    if (!round?.open || round.id !== roundId || round.step !== "challenge") return null;
    const category = session.categories.find((c) => c.id === round.categoryId);
    if (category?.kind !== "distance") return null;
    const { places: list } = parseCategoryConfig("distance", category.config);
    if (list.length === 0) return null;

    const pool = list.map((p) => placeId(category, p));
    const places: LiveRound["places"] = [...round.places];
    let used = state.usedQuestionIds;
    for (const slot of slots) {
      const place = pickPlace(category, list, used, places);
      places[slot] = place;
      used = markUsed(used, pool, placeId(category, place));
    }
    return { ...state, round: { ...round, ...withPlaces(places) }, usedQuestionIds: used };
  });
}

function setSpot(
  sessionId: string,
  { roundId, draw, spot }: Extract<LiveCommand, { type: "spot" }>
): Promise<void> {
  return updateRound(sessionId, roundId, ({ geo }) => {
    if (geo.draw !== draw || geo.spot) return null;
    return spot
      ? { geo: { ...geo, spot }, error: "" }
      : { error: "Street View hat keinen Ort gefunden." };
  });
}

function isTimeUp({ clocks }: LiveGeo, participantId: string): boolean {
  const clock = clocks.find((c) => c.participantId === participantId);
  return clock !== undefined && Date.now() > clock.endsAt + TIME_UP_GRACE_MS;
}

/** One guess per person; until their time is up or the solution shows, it can be changed. */
function setGuess(
  sessionId: string,
  { roundId, draw, participantId, lat, lng }: Extract<LiveCommand, { type: "guess" }>
): Promise<void> {
  return updateRound(sessionId, roundId, ({ geo, showAnswer }) => {
    if (geo.draw !== draw || !geo.spot || showAnswer) return null;
    if (isTimeUp(geo, participantId)) return null;
    const guess = { participantId, lat, lng, distance: distanceInMeters(geo.spot, { lat, lng }) };
    const others = geo.guesses.filter((g) => g.participantId !== participantId);
    return { geo: { ...geo, guesses: [...others, guess] } };
  });
}

function startGuess(
  sessionId: string,
  { roundId, draw, participantId }: StartGuessCommand
): Promise<void> {
  return updateRound(sessionId, roundId, ({ geo, showAnswer }) => {
    if (geo.draw !== draw || !geo.spot || showAnswer || geo.limitMs === 0) return null;
    if (geo.clocks.some((c) => c.participantId === participantId)) return null;
    const clock = { participantId, endsAt: Date.now() + geo.limitMs };
    return { geo: { ...geo, clocks: [...geo.clocks, clock] } };
  });
}

function addTime(
  sessionId: string,
  { roundId, draw, participantId }: Extract<LiveCommand, { type: "moreTime" }>
): Promise<void> {
  return updateRound(sessionId, roundId, ({ geo, showAnswer }) => {
    if (geo.draw !== draw || showAnswer) return null;
    const clocks = geo.clocks.map((c) =>
      participantId === null || c.participantId === participantId
        ? { ...c, endsAt: Math.max(c.endsAt, Date.now()) + MORE_TIME_MS }
        : c
    );
    return { geo: { ...geo, clocks } };
  });
}

function setInk(
  sessionId: string,
  { roundId, draw, at, sheet, strokes }: Extract<LiveCommand, { type: "ink" }>
): Promise<void> {
  return updateRound(sessionId, roundId, ({ step, drawing }) => {
    if (step !== "challenge" || drawing.draw !== draw) return null;
    if (at > drawing.strokes.length || at + strokes.length > MAX_STROKES) return null;
    return {
      drawing: { ...drawing, sheet, strokes: [...drawing.strokes.slice(0, at), ...strokes] },
    };
  });
}

/** Runs a command. Commands that no longer fit the state are ignored. */
export async function runCommand(sessionId: string, command: LiveCommand): Promise<void> {
  const db = getDb();
  switch (command.type) {
    case "spin": {
      const session = await loadSession(sessionId);
      if (!session) return;
      return updateState(sessionId, (state) => {
        if (!canSpin(state)) return null;
        const round = startRound(session, state.next);
        return round && { ...state, round, next: RANDOM_SPIN };
      });
    }
    case "setNext":
      return updateState(sessionId, (state) => ({
        ...state,
        next: { only: command.only, exclude: command.exclude },
      }));
    case "challenge":
    case "another": {
      const session = await loadSession(sessionId);
      if (session) await drawChallenge(session, command);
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
    case "randomPlaces":
      return setRandomPlaces(sessionId, command);
    case "spot":
      return setSpot(sessionId, command);
    case "guess":
      return setGuess(sessionId, command);
    case "startGuess":
      return startGuess(sessionId, command);
    case "moreTime":
      return addTime(sessionId, command);
    case "ink":
      return setInk(sessionId, command);
    case "close":
      return closeRound(sessionId, command.roundId);
    case "giftsDone":
      return finishGifts(sessionId, command.roundId);
    case "addParticipant":
      await db
        .insert(participants)
        .values({ id: command.id, sessionId, name: command.name })
        .onConflictDoNothing();
      return;
    case "changeGifts":
      await db
        .update(participants)
        .set({ gifts: giftsPlus(command.delta) })
        .where(and(eq(participants.id, command.id), eq(participants.sessionId, sessionId)));
      return;
    case "removeParticipant": {
      // Someone who gives or gets a present has to stay in the list.
      const { state } = await loadLive(sessionId);
      if (santa.isInvolved(state.santa.presents, command.id)) return;
      await db
        .delete(participants)
        .where(and(eq(participants.id, command.id), eq(participants.sessionId, sessionId)));
      return;
    }
    case "addPresent":
      return updateSanta(
        sessionId,
        (state, people) => santa.addPresent(state, command, people),
        { duringRound: true }
      );
    case "removePresent":
      return updateSanta(sessionId, (state) => santa.removePresent(state, command.presentId));
    case "startPresents":
      return updateSanta(sessionId, santa.start);
    case "award":
      return updateSanta(sessionId, (state, people) =>
        santa.award(state, command.presentId, command.winnerId, people)
      );
    case "deliver":
      return updateSanta(sessionId, (state) => santa.deliver(state, command.presentId));
    case "nextPresent":
      return updateSanta(sessionId, santa.advance);
    case "undoHandout":
      return updateSanta(sessionId, (state) => santa.undo(state, command.presentId));
    case "resetPresents":
      return updateSanta(sessionId, santa.reset);
  }
}
