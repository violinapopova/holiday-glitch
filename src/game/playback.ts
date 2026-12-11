import { Command, Subscription } from "@effect/ui"
import { Effect, Random, Schema, Stream } from "effect"
import { bulbs, FullPattern, MAX_PATTERN_LENGTH, Message, patternLength } from "./model"
import type { Bulb, PlaybackModel } from "./model"

export class Generate extends Command.Service<Generate>()("GeneratePattern", {
  args: { run: Schema.Number },
  success: Message.cases.Generated,
  mode: "switch",
}) {}

const randomSequence = Effect.replicateEffect(
  Random.nextIntBetween(0, bulbs.length - 1).pipe(Effect.map((index) => bulbs[index])),
  MAX_PATTERN_LENGTH,
)

export const liveSequence = Generate.toLayer(({ run }) =>
  Effect.map(randomSequence, (sequence) => Message.Generated({ run, sequence: FullPattern.make(sequence) })),
)

export const timing = { lead: 450, on: 580, gap: 260 } as const

export const playback = (sequence: ReadonlyArray<Bulb>, run: number) => {
  const steps: Array<readonly [number, Message]> = []
  for (const [index, bulb] of sequence.entries()) {
    steps.push(
      [index === 0 ? timing.lead : timing.gap, Message.Flash({ run, bulb })],
      [timing.on, Message.Flash({ run, bulb: null })],
    )
  }
  steps.push([timing.gap, Message.PlaybackFinished({ run })])
  return Stream.fromIterable(steps).pipe(
    Stream.mapEffect(([delay, message]) => Effect.as(Effect.sleep(delay), message)),
  )
}

export const watchPattern = (model: PlaybackModel) =>
  Subscription.make(
    `playback:${model.run}`,
    playback(model.sequence.slice(0, patternLength(model.repaired)), model.run),
  )
