import { z } from "zod";
import { MAX_STROKES, NO_DRAWING, drawingSchema, sheetSchema, strokeSchema } from "./draw";
import type { GameCategory, GameParticipant } from "./game-types";
import { MAX_PRESENTS, santaSchema } from "./santa";

// The running game, shared by every screen that has the session open (TV and
// remote control). The server owns it: screens send commands to
// /api/live/<sessionId> and poll the same URL for the current snapshot.

const translationSchema = z.object({
  sentence: z.string(),
  languageCode: z.string(),
  answer: z.string(),
  langKey: z.string(),
});
export type LiveTranslation = z.infer<typeof translationSchema>;

const placeSchema = z.object({
  name: z.string().max(300),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
export type LivePlace = z.infer<typeof placeSchema>;

const latLngSchema = placeSchema.omit({ name: true });

const spotSchema = latLngSchema.extend({
  /** Google's id of the panorama. */
  pano: z.string().min(1).max(300),
  heading: z.number().min(-360).max(360),
  /** Address, only shown with the solution. */
  label: z.string().max(300),
});
export type LiveSpot = z.infer<typeof spotSchema>;
/** What guests without a login get to look around. */
export type PublicSpot = Pick<LiveSpot, "pano" | "heading">;

/** The game as guests without a login see it, see /api/look. Must not give the place away. */
export interface PublicLook {
  /** Server clock. */
  now: number;
  players: { id: string; name: string }[];
  /** The running "geo" round, once it has a place. */
  round: {
    id: string;
    draw: number;
    spot: PublicSpot;
    /** When the asking player's time ends. */
    endsAt: number | null;
    /** True if players have a limited time. */
    isTimed: boolean;
    showAnswer: boolean;
    color: string;
    /** Where the map starts, the same for every place. */
    area: { lat: number; lng: number; radiusKm: number };
  } | null;
}

const guessSchema = latLngSchema.extend({
  participantId: z.string(),
  /** Meters from the spot. */
  distance: z.number(),
});
export type LiveGuess = z.infer<typeof guessSchema>;

const geoSchema = z.object({
  /** Goes up with every new place, so late answers for the last one are dropped. */
  draw: z.number().int().default(0),
  /** Where the TV should look. Null for anywhere in the area. The TV must not show it. */
  target: placeSchema.nullable().default(null),
  /** Null while the TV looks for a place. */
  spot: spotSchema.nullable().default(null),
  guesses: z.array(guessSchema).default([]),
  /** The time each player has to guess. 0 is no limit. */
  limitMs: z.number().default(0),
  /** Server time at which a player's guessing ends, from when they opened the map. */
  clocks: z.array(z.object({ participantId: z.string(), endsAt: z.number() })).default([]),
});
export type LiveGeo = z.infer<typeof geoSchema>;

export const NO_GEO: LiveGeo = {
  draw: 0,
  target: null,
  spot: null,
  guesses: [],
  limitMs: 0,
  clocks: [],
};

/** After the time is up, a pin that is already set still gets this long to arrive. */
export const TIME_UP_GRACE_MS = 3000;
export const MORE_TIME_MS = 30_000;

const roundSchema = z.object({
  id: z.string(),
  categoryId: z.string(),
  startedAt: z.number(),
  spinMs: z.number(),
  /** False once the round is finished; the track still shows its result. */
  open: z.boolean(),
  /** Finished, and the remote still asks who got a present for it. */
  asksForGifts: z.boolean().default(false),
  step: z.enum(["intro", "challenge"]),
  showAnswer: z.boolean(),
  questionId: z.string().nullable(),
  letter: z.string(),
  translation: translationSchema.nullable(),
  /** Goes up each time the sentence should be read out on the TV. */
  plays: z.number().int(),
  places: z.tuple([placeSchema.nullable(), placeSchema.nullable()]),
  distance: z.number().nullable(),
  geo: geoSchema.default(NO_GEO),
  drawing: drawingSchema.default(NO_DRAWING),
  error: z.string(),
});
export type LiveRound = z.infer<typeof roundSchema>;

/** What the host has set for the next spin only. The TV must not show it. */
const nextSpinSchema = z.object({
  /** This category comes next. */
  only: z.string().nullable().default(null),
  /** These categories don't come next. */
  exclude: z.array(z.string()).default([]),
});
export type NextSpin = z.infer<typeof nextSpinSchema>;

export const RANDOM_SPIN: NextSpin = { only: null, exclude: [] };

export const liveStateSchema = z.object({
  round: roundSchema.nullable().default(null),
  usedQuestionIds: z.array(z.string()).default([]),
  next: nextSpinSchema.default(RANDOM_SPIN),
  santa: santaSchema.default(santaSchema.parse({})),
});
export type LiveState = z.infer<typeof liveStateSchema>;

export function parseLiveState(raw: unknown): LiveState {
  const result = liveStateSchema.safeParse(raw ?? {});
  return result.success ? result.data : liveStateSchema.parse({});
}

/**
 * The categories the next spin can land on. A choice that no longer fits, say
 * because its category was taken out of the race, is ignored.
 */
export function spinCandidates(categories: GameCategory[], next: NextSpin): GameCategory[] {
  const enabled = categories.filter((c) => c.enabled);
  const only = enabled.filter((c) => c.id === next.only);
  if (only.length) return only;
  const rest = enabled.filter((c) => !next.exclude.includes(c.id));
  return rest.length ? rest : enabled;
}

export interface LiveSnapshot {
  version: number;
  /** When the session was last edited, to notice that a screen is outdated. */
  sessionUpdatedAt: string;
  /** Server clock, to work out how far a running spin is. */
  now: number;
  state: LiveState;
  participants: GameParticipant[];
}

/** Which kind of place a "geo" round goes to; left out, the category decides. */
const geoChoiceSchema = z.discriminatedUnion("source", [
  z.object({ source: z.literal("popular") }),
  z.object({ source: z.literal("random") }),
  z.object({ source: z.literal("own"), place: placeSchema }),
]);
export type GeoChoice = z.infer<typeof geoChoiceSchema>;

const roundId = z.string().max(100);
const participantId = z.string().uuid();
const presentId = z.string().uuid();

export const guessCommandSchema = latLngSchema.extend({
  type: z.literal("guess"),
  roundId,
  draw: z.number().int(),
  participantId,
});
export type GuessCommand = z.infer<typeof guessCommandSchema>;

/** Starts a player's time. Sending it again changes nothing. */
export const startGuessCommandSchema = guessCommandSchema
  .omit({ lat: true, lng: true })
  .extend({ type: z.literal("startGuess") });
export type StartGuessCommand = z.infer<typeof startGuessCommandSchema>;

// Round commands name the round they were meant for, so a late tap from the
// other screen can't act on the next one.
export const liveCommandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("spin") }),
  z.object({
    type: z.literal("setNext"),
    only: z.string().uuid().nullable(),
    exclude: z.array(z.string().uuid()).max(200),
  }),
  z.object({ type: z.literal("challenge"), roundId, geo: geoChoiceSchema.optional() }),
  z.object({ type: z.literal("another"), roundId, geo: geoChoiceSchema.optional() }),
  z.object({ type: z.literal("reveal"), roundId }),
  z.object({ type: z.literal("play"), roundId }),
  z.object({
    type: z.literal("place"),
    roundId,
    slot: z.union([z.literal(0), z.literal(1)]),
    place: placeSchema,
  }),
  // Fills one place of a "distance" round, or both, from the category's list.
  z.object({
    type: z.literal("randomPlaces"),
    roundId,
    slots: z.array(z.union([z.literal(0), z.literal(1)])).min(1).max(2),
  }),
  // The TV looks up the place, because the Maps key only works in the browser.
  // A null spot means that it found none.
  z.object({
    type: z.literal("spot"),
    roundId,
    draw: z.number().int(),
    spot: spotSchema.nullable(),
  }),
  guessCommandSchema,
  startGuessCommandSchema,
  // Without a participant, for everyone who has started.
  z.object({
    type: z.literal("moreTime"),
    roundId,
    draw: z.number().int(),
    participantId: participantId.nullable(),
  }),
  // The drawing from line `at` on is replaced by `strokes`. Sending the same
  // twice changes nothing, so the phone can simply try again.
  z.object({
    type: z.literal("ink"),
    roundId,
    draw: z.number().int(),
    at: z.number().int().min(0),
    sheet: sheetSchema,
    strokes: z.array(strokeSchema).max(MAX_STROKES),
  }),
  z.object({ type: z.literal("close"), roundId }),
  z.object({ type: z.literal("giftsDone"), roundId }),
  z.object({
    type: z.literal("addParticipant"),
    id: participantId,
    name: z.string().trim().min(1).max(60),
  }),
  z.object({
    type: z.literal("changeGifts"),
    id: participantId,
    delta: z.number().int().min(-100).max(100),
  }),
  z.object({ type: z.literal("removeParticipant"), id: participantId }),
  // The present rounds (lib/santa.ts). They name the present they are about.
  z.object({
    type: z.literal("addPresent"),
    id: presentId,
    giverId: participantId.nullable(),
    recipientId: participantId,
  }),
  z.object({
    type: z.literal("setPresentCount"),
    count: z.number().int().min(0).max(MAX_PRESENTS),
  }),
  z.object({ type: z.literal("removePresent"), presentId }),
  z.object({ type: z.literal("startPresents") }),
  z.object({ type: z.literal("award"), presentId, winnerId: participantId.nullable() }),
  z.object({ type: z.literal("deliver"), presentId }),
  z.object({ type: z.literal("nextPresent") }),
  z.object({ type: z.literal("undoHandout"), presentId }),
  z.object({ type: z.literal("resetPresents") }),
]);
export type LiveCommand = z.infer<typeof liveCommandSchema>;
