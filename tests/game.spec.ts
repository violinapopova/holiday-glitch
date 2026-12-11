import { expect, test } from "@playwright/test"
import type { Page } from "@playwright/test"

const controls: Record<string, { key: string; label: string }> = {
  ruby: { key: "1", label: "Ruby" },
  gold: { key: "2", label: "Gold" },
  mint: { key: "3", label: "Mint" },
  ice: { key: "4", label: "Ice" },
}

const readPattern = async (page: Page, length = 3) => {
  const board = page.getByRole("group", { name: "Workshop bulbs", includeHidden: true })
  await board.evaluate((element, length) => {
    const observed: string[] = []
    element.removeAttribute("data-observed")
    const observer = new MutationObserver((changes) => {
      for (const { target } of changes) {
        if (target instanceof HTMLElement && target.dataset.lit === "true" && target.dataset.bulb) {
          observed.push(target.dataset.bulb)
          element.setAttribute("data-observed", JSON.stringify(observed))
          if (observed.length === length) observer.disconnect()
        }
      }
    })
    observer.observe(element, { attributeFilter: ["data-lit"], subtree: true })
  }, length)
  return async () => {
    await expect(page.getByRole("status")).toContainText("Your turn", { timeout: 9000 })
    const pattern: string[] = JSON.parse((await board.getAttribute("data-observed")) ?? "[]")
    expect(pattern).toHaveLength(length)
    return pattern.map((id) => controls[id])
  }
}

test("start and play by keyboard, then reset mid-playback", async ({ page }) => {
  await page.goto("/")
  const getPattern = await readPattern(page)
  const start = page.getByRole("button", { name: "Start repair" })
  await start.focus()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("status")).toContainText("Watch the lights")
  await page.keyboard.press("1")
  const pattern = await getPattern()
  await expect(page.getByRole("button", { name: "Enter the pattern" })).toBeFocused()
  for (const { key } of pattern) await page.keyboard.press(key)
  await expect(page.getByRole("status")).toContainText("Circuit repaired")
  await expect(page.getByLabel("Repair progress")).toContainText("Post room: lit")
  await expect(page.locator(".scene .window.powered")).toHaveCount(1)
  await expect(page.locator(".scene .window.circuit--post-room")).toHaveClass(/powered/)

  await page.keyboard.press("Enter")
  await expect(page.getByRole("status")).toContainText("Watch the lights")
  await page.keyboard.press("Tab")
  await expect(page.getByRole("button", { name: "Reset" })).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(page.getByRole("status")).toContainText("Standing by")
  await expect(page.getByLabel("Repair progress")).toContainText("Post room: unlit")
  await expect(page.locator(".scene .window.powered")).toHaveCount(0)
})

test("shows the win summary, preserves the workshop on Escape, and replays", async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto("/")
  const dialog = page.getByRole("dialog", { name: "You saved the holidays!" })
  await expect(dialog).toBeHidden()
  for (let length = 3; length <= 7; length++) {
    const getPattern = await readPattern(page, length)
    await page.getByRole("button", { name: length === 3 ? "Start repair" : "Next circuit" }).click()
    for (const { label } of await getPattern()) {
      await page.getByRole("button", { name: label }).click()
    }
  }
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText("5 / 5")
  await expect(dialog).toContainText("7 lights")
  await expect(dialog.getByRole("button", { name: "View workshop" })).toBeFocused()
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(page.locator(".scene .window.powered")).toHaveCount(5)

  const trigger = page.getByRole("button", { name: "View summary" })
  await trigger.click()
  await expect(dialog).toBeVisible()
  await dialog.getByRole("button", { name: "View workshop" }).click()
  await expect(trigger).toBeFocused()
  await trigger.click()
  await expect(dialog).toBeVisible()
  // The board is inert while the dialog is open, but still exists in the DOM.
  const replayPattern = await readPattern(page)
  await dialog.getByRole("button", { name: "Play again" }).focus()
  await page.keyboard.press("Enter")
  await expect(dialog).toBeHidden()
  await expect(page.getByRole("status")).toContainText("Watch the lights")
  await expect(page.locator(".scene .window.powered")).toHaveCount(0)
  const replay = await replayPattern()
  await expect(page.getByRole("button", { name: "Enter the pattern" })).toBeFocused()
  for (const { key } of replay) await page.keyboard.press(key)
  await expect(page.getByRole("status")).toContainText("Circuit repaired")
})

test.describe("touch layout", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" })

  test("plays with touch in a narrow viewport, without horizontal scrolling", async ({ page }) => {
    await page.goto("/")
    await expect(page.getByRole("heading", { name: "Holiday Glitch." })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
    const getPattern = await readPattern(page)
    await page.getByRole("button", { name: "Start repair" }).tap()
    for (const { label } of await getPattern()) {
      await page.getByRole("button", { name: label }).tap()
    }
    await expect(page.getByRole("status")).toContainText("Circuit repaired")
    await expect(page.getByText("1 / 5 lit")).toBeVisible()
  })
})
