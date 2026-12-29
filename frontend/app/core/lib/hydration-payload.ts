// Start of the inline scripts React Router uses to pass the loader data to the
// client (see StreamTransfer in react-router).
const PAYLOAD_PREFIX = "window.__reactRouterContext.streamController.enqueue("

/**
 * Empties the inline loader data scripts once they have been executed.
 *
 * The Keeper browser extension runs a quadratic email regex on the page text,
 * inline scripts included, when the page unloads. The home payload (~225 KB of
 * escaped JSON) froze the tab for ~9s on every refresh.
 *
 * Call it after hydration: React Router has copied the data into memory by then
 * and never reads the scripts again.
 */
export function clearHydrationPayload(doc: Document): void {
  // While the document is still streaming, a script may be in the DOM without
  // having run yet: clearing it would lose its data.
  if (doc.readyState === "loading") {
    doc.addEventListener("DOMContentLoaded", () => clearHydrationPayload(doc), { once: true })
    return
  }

  for (const script of doc.querySelectorAll("script:not([src])")) {
    if (script.textContent?.startsWith(PAYLOAD_PREFIX)) script.textContent = ""
  }
}
