import { z } from "zod";
import type { GameParticipant } from "./game-types";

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
  // Google place IDs are URL-safe base64-like strings.
  id: z.string().regex(/^[A-Za-z0-9_-]{1,512}$/),
  name: z.string().max(300),
});
export type LivePlace = z.infer<typeof placeSchema>;

const roundSchema = z.object({
  id: z.string(),
  categoryId: z.string(),
  /** Which of the category's slices the wheel stops on (modulo their number). */
  pick: z.number().int(),
  startedAt: z.number(),
  spinMs: z.number(),
  /** False once the round is finished; the wheel still shows its result. */
  open: z.boolean(),
  step: z.enum(["intro", "challenge"]),
  showAnswer: z.boolean(),
  questionId: z.string().nullable(),
  letter: z.string(),
  translation: translationSchema.nullable(),
  /** Goes up each time the sentence should be read out on the TV. */
  plays: z.number().int(),
  places: z.tuple([placeSchema.nullable(), placeSchema.nullable()]),
  distance: z.number().nullable(),
  error: z.string(),
});
export type LiveRound = z.infer<typeof roundSchema>;

export const liveStateSchema = z.object({
  round: roundSchema.nullable().default(null),
  usedQuestionIds: z.array(z.string()).default([]),
});
export type LiveState = z.infer<typeof liveStateSchema>;

export function parseLiveState(raw: unknown): LiveState {
  const result = liveStateSchema.safeParse(raw ?? {});
  return result.success ? result.data : liveStateSchema.parse({});
}

export interface LiveSnapshot {
  version: number;
  /** Server clock, to work out how far a running spin is. */
  now: number;
  state: LiveState;
  participants: GameParticipant[];
}

const roundId = z.string().max(100);
const participantId = z.string().uuid();

// Round commands name the round they were meant for, so a late tap from the
// other screen can't act on the next one.
export const liveCommandSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("spin") }),
  z.object({ type: z.literal("challenge"), roundId }),
  z.object({ type: z.literal("another"), roundId }),
  z.object({ type: z.literal("reveal"), roundId }),
  z.object({ type: z.literal("play"), roundId }),
  z.object({
    type: z.literal("place"),
    roundId,
    slot: z.union([z.literal(0), z.literal(1)]),
    place: placeSchema,
  }),
  z.object({ type: z.literal("close"), roundId }),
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
]);
export type LiveCommand = z.infer<typeof liveCommandSchema>;
