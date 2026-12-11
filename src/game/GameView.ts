import type { View } from "@effect/ui"
import { Html } from "@effect/ui/html"
import workshop from "../workshop.svg"
import { bulbInfo, bulbs, circuits, MAX_PATTERN_LENGTH, Message, patternLength, ROUND_COUNT } from "./model"
import type { GameModel } from "./model"

export const ConsoleAction = Html.ref("ConsoleAction", "button")

type GameView = View.WithTags<Message, {}, Html.Elements>

type ConsoleState = {
  title: string
  detail: string
  icon: "✦" | "!" | "✓"
  action: { label: string; message?: Message }
}

const consoleState = (model: GameModel): ConsoleState => {
  switch (model.phase) {
    case "ready":
      return {
        title: "Standing by",
        detail: "Start the repair to see your first light pattern.",
        icon: "✦",
        action: { label: "Start repair", message: Message.Start() },
      }
    case "generating":
      return {
        title: "Locating signal",
        detail: "Finding a clear channel to the workshop.",
        icon: "✦",
        action: { label: "Finding signal…" },
      }
    case "playback":
      return {
        title: "Watch the lights",
        detail: "Remember the order. Repeated lights count twice.",
        icon: "✦",
        action: { label: "Pattern playing…" },
      }
    case "input":
      return {
        title: "Your turn",
        detail: `Repeat the pattern · ${model.position} of ${patternLength(model.repaired)} entered.`,
        icon: "✦",
        action: { label: "Enter the pattern" },
      }
    case "retry": {
      const expected = bulbInfo[model.sequence[model.position]]
      return {
        title: "Signal mismatch",
        detail: `Step ${model.position + 1} was ${expected.label} ${expected.symbol}. Try the same pattern again.`,
        icon: "!",
        action: { label: "Retry pattern", message: Message.Continue() },
      }
    }
    case "round-clear":
      return {
        title: "Circuit repaired",
        detail: `${circuits[model.repaired - 1].label} is lit! The next pattern adds one more light.`,
        icon: "✓",
        action: { label: "Next circuit", message: Message.Continue() },
      }
    case "restored":
      return {
        title: "Workshop restored!",
        detail: "All five circuits are back online. The holidays are saved.",
        icon: "✓",
        action: { label: "Play again", message: Message.Start() },
      }
  }
}

export const lightConsole = (h: GameView, model: GameModel) => {
  const { title, detail, action, icon } = consoleState(model)
  const round = Math.min(model.repaired + 1, ROUND_COUNT)
  const canPress = model.phase === "input"
  const active = model.phase === "playback" ? model.active : null

  return h.section.class("panel console").attr("aria-labelledby", "console-title").children(
    h.div.class("panel-heading").children(
      h.h2.id("console-title").children("Light console"),
      h.span.class("tag").children(`Round ${round} of ${ROUND_COUNT}`),
    ),
    h.div.class("board").attr("aria-label", "Workshop bulbs").attr("role", "group").children(
      ...bulbs.map((id) => {
        const bulb = bulbInfo[id]
        const lit = active === id
        return h.button
          .class(`bulb bulb--${id}${lit ? " is-lit" : ""}`)
          .attr("type", "button")
          .attr("aria-disabled", canPress ? "false" : "true")
          .attr("aria-keyshortcuts", bulb.key)
          .attr("aria-label", bulb.label)
          .attr("data-bulb", id)
          .attr("data-lit", String(lit))
          .on("click", Message.Press({ bulb: id }))
          .children(
            h.span.class("lamp").attr("aria-hidden", "true").children(
              h.span.class("lamp-cap"),
              h.span.class("lamp-glass").children(bulb.symbol),
            ),
            h.span.class("bulb-meta").attr("aria-hidden", "true").children(
              h.span(bulb.label),
              h.kbd(bulb.key),
            ),
          )
      }),
    ),
    h.p.class("sr-only").attr("aria-live", "assertive").children(active ? bulbInfo[active].label : ""),
    h.div.class(`status status--${model.phase}`).attr("role", "status").attr("aria-atomic", "true").children(
      h.span.class("status-icon").attr("aria-hidden", "true").children(icon),
      h.div(h.strong(title), h.p(detail)),
    ),
    h.div.class("actions").children(
      h.button.class("primary")
        .ref(ConsoleAction)
        .attr("type", "button")
        .attr("aria-disabled", action.message ? "false" : "true")
        .on("click", () => action.message)
        .children(action.label),
      h.button.class("reset")
        .attr("type", "button")
        .attr("aria-disabled", model.phase === "ready" ? "true" : "false")
        .on("click", Message.Reset())
        .children("Reset"),
    ),
    model.phase === "restored" && h.button.class("summary-trigger")
      .attr("type", "button")
      .attr("aria-haspopup", "dialog")
      .on("click", Message.OpenSummary())
      .children("View summary"),
  )
}

export const workshopOutpost = (h: GameView, repaired: number) => {
  const progress = circuits.map(({ id, label }, index) => {
    const lit = index < repaired
    return { label, lit, number: String(index + 1).padStart(2, "0"), className: `circuit--${id}${lit ? " powered" : ""}` }
  })

  return h.section.class("panel workshop").attr("aria-labelledby", "workshop-title").children(
    h.div.class("scene").attr("aria-hidden", "true").children(
      h.img.attr("src", workshop).attr("alt", ""),
      ...progress.map(({ className }) => h.span.class(`window ${className}`)),
    ),
    h.div.class("workshop-progress").children(
      h.div.class("panel-heading").children(
        h.h2.id("workshop-title").children("Workshop outpost"),
        h.span.class("tag").children(`${repaired} / ${ROUND_COUNT} lit`),
      ),
      h.ol.class("circuits").attr("aria-label", "Repair progress").children(
        ...progress.map(({ className, label, lit, number }) =>
          h.li.class(className).children(
            h.span.class("circuit-lens").attr("aria-hidden", "true").children(lit ? "✦" : number),
            h.span.attr("aria-hidden", "true").children(label),
            h.span.class("sr-only").children(`${label}: ${lit ? "lit" : "unlit"}`),
          ),
        ),
      ),
    ),
  )
}

export const winSummary = (h: GameView, model: GameModel) =>
  h.dialog.class("win-summary")
    .attr("aria-labelledby", "win-title")
    .attr("aria-describedby", "win-detail")
    .modal(model.phase === "restored" && model.summaryOpen)
    .on("cancel", Message.CloseSummary())
    .children(
      h.div.class("win-badge").attr("aria-hidden", "true").children("✦"),
      h.h2.id("win-title").children("You saved the holidays!"),
      h.p.id("win-detail").children("The workshop is glowing again. Here’s how your repair went."),
      h.dl.class("win-stats").children(
        h.div(h.dt("Circuits repaired"), h.dd(`${model.repaired} / ${ROUND_COUNT}`)),
        h.div(h.dt("Longest pattern"), h.dd(`${MAX_PATTERN_LENGTH} lights`)),
        h.div(h.dt("Missed guesses"), h.dd(String(model.mistakes))),
      ),
      h.div.class("actions win-actions").children(
        h.button.class("reset")
          .attr("type", "button")
          .attr("autofocus", "")
          .on("click", Message.CloseSummary())
          .children("View workshop"),
        h.button.class("primary")
          .attr("type", "button")
          .on("click", Message.Start())
          .children("Play again"),
      ),
    )
