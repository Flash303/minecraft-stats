import type { EntryContext } from "react-router";
import { ServerRouter } from "react-router";
import { renderToReadableStream } from "react-dom/server";
import { isbot } from "isbot";
import { applySecurityHeaders } from "../security";
// Register all 12 locales in the i18n registry before the SSR render:
// meta() and the HTML depend on the language resolved from the cookie.
import "./core/lib/i18n.server";

// Pending deferred data is rejected after 5s (replaces the `abortDelay`
// prop of <ServerRouter>, removed in React Router 8).
export const streamTimeout = 5000;

export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  reactRouterContext: EntryContext
) {
  const prohibitOutOfOrder =
    isbot(request.headers.get("user-agent")) || reactRouterContext.isSpaMode;

  const body = await renderToReadableStream(
    <ServerRouter
      context={reactRouterContext}
      url={request.url}
    />,
    {
      signal: request.signal,
      onError(error: unknown) {
        if (!request.signal.aborted) {
          console.error(error);
          responseStatusCode = 500;
        }
      },
    }
  );

  if (prohibitOutOfOrder) {
    await body.allReady;
  }

  responseHeaders.set("Content-Type", "text/html; charset=utf-8");
  const existingLink = responseHeaders.get("Link");
  const llmsLink = '</llms.txt>; rel="describedby"';
  if (!existingLink) {
    responseHeaders.set("Link", llmsLink);
  } else if (!existingLink.includes("llms.txt")) {
    responseHeaders.set("Link", `${existingLink}, ${llmsLink}`);
  }
  applySecurityHeaders(responseHeaders);

  return new Response(body, {
    headers: responseHeaders,
    status: responseStatusCode,
  });
}
