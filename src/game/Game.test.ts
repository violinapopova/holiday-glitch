import { HtmlLocator, HtmlPlay } from "@effect/ui/html/testing"
import { TestHost } from "@effect/ui/testing"
import { Effect, Layer, Ref, Schema } from "effect"
import { TestClock } from "effect/testing"
import { describe, expect, it } from "vitest"
import { Game } from "./Game"
import { bulbInfo, FullPattern, GameModel, initialModel, Message, patternLength, ROUND_COUNT, transition } from "./model"
import type { Bulb } from "./model"
import { Generate, timing } from "./playback"

const fixed = FullPattern.make(["ruby", "ruby", "ice", "mint", "gold", "ice", "mint"])
const alternate = FullPattern.make(["gold", "ice", "mint", "ruby", "gold", "gold", "ice"])
const button = (name: string) => HtmlLocator.role("button", { name })
const status = HtmlLocator.role("status")
const summary = HtmlLocator.role("dialog", { name: "You saved the holidays!" })
const decodeModel = Schema.decodeUnknownSync(GameModel, { onExcessProperty: "error" })
const playFor = (length: number) => timing.lead + length * (timing.on + timing.gap)
const bulbButton = (bulb: Bulb) => button(bulbInfo[bulb].label)

const withGame = <E>(
  run: (play: HtmlPlay.HtmlPlay<GameModel, Message, never, {}>, generationCount: Ref.Ref<number>) =>
    Effect.Effect<void, E, TestClock.TestClock>,
) => Effect.runPromise(Effect.gen(function* () {
  const generationCount = yield* Ref.make(0)
  const generate = Generate.toLayer(({ run }) => Ref.getAndUpdate(generationCount, (n) => n + 1).pipe(
    Effect.map((n) => Message.Generated({ run, sequence: n === 0 ? fixed : alternate })),
  ))
  return yield* Effect.gen(function* () {
    const play = yield* HtmlPlay.make(Game, {})
    return yield* run(play, generationCount)
  }).pipe(Effect.provide(Layer.mergeAll(TestHost.layer(), TestClock.layer(), generate)))
}).pipe(Effect.scoped))

describe("Holiday Glitch", () => {
  it("plays all five rounds, retries the same prefix after a mistake, and generates a new game", () =>
    withGame((play, generationCount) => Effect.gen(function* () {
      yield* play.click(button("Start repair"))
      yield* play.expect(status).toHaveText(/Watch the lights/)

      // Separate two consecutive flashes of the same bulb with a dark gap.
      yield* TestClock.adjust(timing.lead)
      yield* play.expect(bulbButton("ruby")).toHaveAttribute("data-lit", "true")
      yield* TestClock.adjust(timing.on)
      yield* play.expect(bulbButton("ruby")).toHaveAttribute("data-lit", "false")
      yield* TestClock.adjust(timing.gap)
      yield* play.expect(bulbButton("ruby")).toHaveAttribute("data-lit", "true")
      yield* TestClock.adjust(playFor(3) - timing.lead - timing.on - timing.gap)
      yield* play.expect(status).toHaveText(/Your turn/)

      yield* play.click(bulbButton("ruby"))
      yield* play.click(bulbButton("gold"))
      yield* play.expect(status).toHaveText(/Step 2 was Ruby/)
      yield* play.click(button("Retry pattern"))
      yield* TestClock.adjust(playFor(3))
      yield* play.expect(status).toHaveText(/0 of 3 entered/)

      for (let round = 0; round < ROUND_COUNT; round++) {
        const length = patternLength(round)
        if (round > 0) {
          yield* play.click(button("Next circuit"))
          yield* TestClock.adjust(playFor(length))
        }
        for (const bulb of fixed.slice(0, length)) yield* play.click(bulbButton(bulb))
        if (round < ROUND_COUNT - 1) yield* play.expect(status).toHaveText(/Circuit repaired/)
      }

      expect(yield* Ref.get(generationCount)).toBe(1)
      expect(decodeModel(play.root.model())).toMatchObject({ phase: "restored", summaryOpen: true })
      yield* play.expect(summary).toHaveText(/5 \/ 5.*7 lights.*Missed guesses1/)
      yield* play.click(button("View workshop"))
      yield* play.expect(status).toHaveText(/Workshop restored/)
      yield* play.click(button("View summary"))
      yield* play.expect(summary).toHaveText(/5 \/ 5/)
      yield* play.click(button("View workshop"))
      yield* play.click(button("Play again"))
      yield* TestClock.adjust(timing.lead)
      yield* play.expect(bulbButton("gold")).toHaveAttribute("data-lit", "true")
      expect(yield* Ref.get(generationCount)).toBe(2)
      expect(play.root.model()?.mistakes).toBe(0)
    })),
  )

  it("cancels playback on reset and plays only the replacement sequence", () =>
    withGame((play) => Effect.gen(function* () {
      yield* play.click(button("Start repair"))
      yield* TestClock.adjust(timing.lead)
      yield* play.expect(bulbButton("ruby")).toHaveAttribute("data-lit", "true")
      yield* play.click(button("Reset"))
      yield* play.expect(bulbButton("ruby")).toHaveAttribute("data-lit", "false")
      yield* TestClock.adjust(playFor(7))
      yield* play.expect(status).toHaveText(/Standing by/)

      yield* play.click(button("Start repair"))
      yield* TestClock.adjust(timing.lead)
      yield* play.expect(bulbButton("gold")).toHaveAttribute("data-lit", "true")
      yield* play.expect(bulbButton("ruby")).toHaveAttribute("data-lit", "false")
    })),
  )

  it("ignores input during playback and results from superseded runs", () => {
    const started = transition(initialModel(), Message.Start())
    const reset = transition(started, Message.Reset())
    const replacement = transition(reset, Message.Start())
    const playing = transition(replacement, Message.Generated({ run: replacement.run, sequence: fixed }))
    expect(transition(replacement, Message.Generated({ run: started.run, sequence: alternate }))).toBe(replacement)
    expect(transition(playing, Message.Press({ bulb: "ruby" }))).toBe(playing)
    expect(transition(playing, Message.Flash({ run: started.run, bulb: "ruby" }))).toBe(playing)
    expect(transition(playing, Message.PlaybackFinished({ run: started.run }))).toBe(playing)
  })

  it("only accepts complete patterns at the generator boundary", () => {
    const decode = Schema.decodeUnknownSync(Message.cases.Generated)
    expect(decode({ _tag: "Generated", run: 1, sequence: fixed }).sequence).toEqual(fixed)
    for (const sequence of [[], fixed.slice(1), [...fixed, "ruby"]]) {
      expect(() => decode({ _tag: "Generated", run: 1, sequence })).toThrow()
    }
    expect(() => FullPattern.make([])).toThrow()
    expect(() => decode(Message.Reset())).toThrow()
  })

  it("keeps phase-specific fields out of unrelated states", () => {
    const ready = initialModel()
    const generating = transition(ready, Message.Start())
    const playback = transition(generating, Message.Generated({ run: generating.run, sequence: fixed }))
    const flashing = transition(playback, Message.Flash({ run: playback.run, bulb: "ruby" }))
    const input = transition(flashing, Message.PlaybackFinished({ run: playback.run }))
    const retry = transition(input, Message.Press({ bulb: "gold" }))
    const replay = transition(retry, Message.Continue())
    for (const model of [ready, generating, playback, flashing, input, retry, replay]) {
      expect(decodeModel(model)).toEqual(model)
    }

    expect(() => decodeModel({ ...ready, sequence: fixed })).toThrow()
    expect(() => decodeModel({ ...flashing, summaryOpen: true })).toThrow()
    expect(() => decodeModel({ ...input, active: "ruby" })).toThrow()
  })
})
