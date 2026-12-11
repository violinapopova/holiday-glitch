import "@fontsource-variable/figtree"
import "@fontsource-variable/fraunces/full.css"
import { BrowserHost } from "@effect/ui/html"
import { Effect, Layer } from "effect"
import { Game } from "./game/Game"
import { liveSequence } from "./game/playback"
import "./styles.css"

const root = document.getElementById("app")
if (!root) throw new Error("Missing #app")

BrowserHost.mount(Game, {}, root).pipe(
  Layer.provide(liveSequence),
  Layer.launch,
  Effect.runFork,
)
