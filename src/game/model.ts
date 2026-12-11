import { UiSchema } from "@effect/ui"
import { Schema } from "effect"

export const bulbs = ["ruby", "gold", "mint", "ice"] as const
export const bulbInfo = {
  ruby: { label: "Ruby", symbol: "✦", key: "1" },
  gold: { label: "Gold", symbol: "◆", key: "2" },
  mint: { label: "Mint", symbol: "▲", key: "3" },
  ice: { label: "Ice", symbol: "●", key: "4" },
} as const

const Bulb = Schema.Literals(bulbs)
export type Bulb = typeof Bulb.Type

export const circuits = [
  { id: "post-room", label: "Post room" },
  { id: "toy-bench", label: "Toy bench" },
  { id: "star-loft", label: "Star loft" },
  { id: "ribbon-room", label: "Ribbon room" },
  { id: "dispatch", label: "Dispatch" },
] as const
export const ROUND_COUNT = circuits.length
export const patternLength = (round: number) => round + 3
export const MAX_PATTERN_LENGTH = patternLength(ROUND_COUNT - 1)
export const FullPattern = Schema.Array(Bulb)
  .check(Schema.isBetweenLength(MAX_PATTERN_LENGTH, MAX_PATTERN_LENGTH))
  .pipe(Schema.brand("FullPattern"))

const newRunFields = {
  run: Schema.Number,
  repaired: Schema.Literal(0),
  mistakes: Schema.Literal(0),
}

const RoundData = Schema.Struct({
  run: Schema.Number,
  repaired: Schema.Number,
  mistakes: Schema.Number,
  sequence: FullPattern,
})
type RoundData = typeof RoundData.Type

export const GameModel = Schema.Union([
  Schema.Struct({ ...newRunFields, phase: Schema.Literal("ready") }),
  Schema.Struct({ ...newRunFields, phase: Schema.Literal("generating") }),
  Schema.Struct({ ...RoundData.fields, phase: Schema.Literal("playback"), active: Schema.NullOr(Bulb) }),
  Schema.Struct({ ...RoundData.fields, phase: Schema.Literal("input"), position: Schema.Number }),
  Schema.Struct({ ...RoundData.fields, phase: Schema.Literal("retry"), position: Schema.Number }),
  Schema.Struct({ ...RoundData.fields, phase: Schema.Literal("round-clear") }),
  Schema.Struct({
    phase: Schema.Literal("restored"),
    run: Schema.Number,
    repaired: Schema.Literal(ROUND_COUNT),
    mistakes: Schema.Number,
    summaryOpen: Schema.Boolean,
  }),
])
export type GameModel = typeof GameModel.Type
export type PlaybackModel = Extract<GameModel, { phase: "playback" }>

export const Message = UiSchema.TaggedEnum({
  Start: {},
  Reset: {},
  Continue: {},
  OpenSummary: {},
  CloseSummary: {},
  Generated: { run: Schema.Number, sequence: FullPattern },
  Flash: { run: Schema.Number, bulb: Schema.NullOr(Bulb) },
  PlaybackFinished: { run: Schema.Number },
  Press: { bulb: Bulb },
})
export type Message = typeof Message.Type

export const initialModel = (run = 0): Extract<GameModel, { phase: "ready" }> => ({
  phase: "ready",
  repaired: 0,
  mistakes: 0,
  run,
})

const roundData = ({ run, repaired, mistakes, sequence }: RoundData): RoundData => ({
  run,
  repaired,
  mistakes,
  sequence,
})

const watch = (model: RoundData): PlaybackModel => ({
  ...roundData(model),
  phase: "playback",
  active: null,
  run: model.run + 1,
})

export const transition = (model: GameModel, message: Message): GameModel => {
  switch (message._tag) {
    case "Start":
      return model.phase === "ready" || model.phase === "restored"
        ? { ...initialModel(model.run + 1), phase: "generating" }
        : model
    case "Reset":
      return model.phase === "ready" ? model : initialModel(model.run + 1)
    case "OpenSummary":
      return model.phase === "restored" ? { ...model, summaryOpen: true } : model
    case "CloseSummary":
      return model.phase === "restored" && model.summaryOpen ? { ...model, summaryOpen: false } : model
    case "Generated":
      return model.phase === "generating" && model.run === message.run
        ? watch({ ...model, sequence: message.sequence })
        : model
    case "Continue":
      return model.phase === "retry" || model.phase === "round-clear" ? watch(model) : model
    case "Flash":
      return model.phase === "playback" && model.run === message.run
        ? { ...model, active: message.bulb }
        : model
    case "PlaybackFinished":
      return model.phase === "playback" && model.run === message.run
        ? { ...roundData(model), phase: "input", position: 0 }
        : model
    case "Press": {
      if (model.phase !== "input") return model
      if (message.bulb !== model.sequence[model.position]) {
        return { ...model, phase: "retry", mistakes: model.mistakes + 1 }
      }
      const position = model.position + 1
      if (position < patternLength(model.repaired)) return { ...model, position }
      const repaired = model.repaired + 1
      if (repaired === ROUND_COUNT) {
        return { phase: "restored", repaired, run: model.run, mistakes: model.mistakes, summaryOpen: true }
      }
      return { ...roundData(model), phase: "round-clear", repaired }
    }
  }
}
