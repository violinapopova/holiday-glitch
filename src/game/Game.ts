import { Component } from "@effect/ui"
import { Html, HtmlCommand } from "@effect/ui/html"
import { ConsoleAction, lightConsole, winSummary, workshopOutpost } from "./GameView"
import { bulbInfo, bulbs, GameModel, initialModel, Message, transition } from "./model"
import { Generate, watchPattern } from "./playback"

export const Game = Html.component({
  name: "HolidayGlitch",
  model: GameModel,
  message: Message,
}).make({
  init: () => initialModel(),
  update: ($, message) => {
    const next = transition($.model, message)
    if (message._tag === "Start" && next !== $.model) {
      const step = $.set(next).run(Generate.make({ run: next.run }))
      return $.model.phase === "restored" && $.model.summaryOpen
        ? step.run(HtmlCommand.focus(ConsoleAction, () => Component.noop))
        : step
    }
    return next
  },
  subscriptions: ({ model }) => [model.phase === "playback" && watchPattern(model)],
  view: (h, model) => {
    const restored = model.phase === "restored"

    return h.div.class("page").attr("data-restored", String(restored)).children(
      h.header.class("site-header").children(
        h.div.class("brand").children(
          h.span.class("brand-icon").attr("aria-hidden", "true").children("✦"),
          h.strong("North Pole Workshop"),
        ),
        h.span.class(`signal${restored ? " online" : ""}`).children(
          h.i.attr("aria-hidden", "true"),
          restored ? "System online" : "Glitch detected",
        ),
      ),
      h.main
        .on("keydown", ({ key, repeat, composing, editable, alt, meta, ctrl }) => {
          if (model.phase !== "input" || repeat || composing || editable || alt || meta || ctrl) return
          const bulb = bulbs.find((id) => bulbInfo[id].key === key)
          return bulb ? Message.Press({ bulb }) : undefined
        })
        .class("dashboard")
        .children(
          h.div.class("play-area").children(
            h.div.class("intro").children(
              h.h1("Holiday Glitch."),
              h.p.class("intro-copy").children(
                "The North Pole has gone dark. Watch the lights, repeat the pattern, and bring the workshop back to life.",
              ),
            ),
            lightConsole(h, model),
            h.p.class("controls").children(
              "Tap a bulb, press ",
              h.kbd("1"), "–", h.kbd("4"),
              ", or use ", h.kbd("Tab"), " and ", h.kbd("Enter"), ".",
            ),
          ),
          workshopOutpost(h, model.repaired),
        ),
      h.footer.class("site-footer").children(
        h.span("Frontend Queens Holiday Challenge"),
        h.span("Made with Effect UI + Effect"),
      ),
      winSummary(h, model),
    )
  },
})
