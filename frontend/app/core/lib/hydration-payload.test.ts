import { describe, expect, test } from "bun:test"
import { clearHydrationPayload } from "./hydration-payload"

const PAYLOAD = 'window.__reactRouterContext.streamController.enqueue("[{\\"_1\\":2}]");'
const OTHERS = [
  "window.__reactRouterContext.streamController.close();",
  'window.__reactRouterContext = {"ssr":true};',
  "(function(){document.documentElement.classList.toggle('dark')})();",
  '{"@context":"https://schema.org"}',
]

function fakeDocument(texts: string[], readyState: DocumentReadyState = "complete") {
  const scripts = texts.map((textContent) => ({ textContent }))
  const listeners: (() => void)[] = []
  const doc = {
    readyState,
    querySelectorAll: () => scripts,
    addEventListener: (_event: string, listener: () => void) => listeners.push(listener),
  }
  return { doc, scripts, listeners, asDocument: doc as unknown as Document }
}

describe("clearHydrationPayload", () => {
  test("empties every payload script and leaves the others untouched", () => {
    const { asDocument, scripts } = fakeDocument([PAYLOAD, ...OTHERS, PAYLOAD])
    clearHydrationPayload(asDocument)
    expect(scripts.map((s) => s.textContent)).toEqual(["", ...OTHERS, ""])
  })

  test("can run twice", () => {
    const { asDocument, scripts } = fakeDocument([PAYLOAD, ...OTHERS])
    clearHydrationPayload(asDocument)
    clearHydrationPayload(asDocument)
    expect(scripts.map((s) => s.textContent)).toEqual(["", ...OTHERS])
  })

  test("waits for the end of the document before clearing", () => {
    const { doc, asDocument, scripts, listeners } = fakeDocument([PAYLOAD], "loading")
    clearHydrationPayload(asDocument)
    expect(scripts[0]?.textContent).toBe(PAYLOAD)

    doc.readyState = "interactive"
    listeners.forEach((listener) => listener())
    expect(scripts[0]?.textContent).toBe("")
  })
})
