# Architecture intent — data fetching (frontend)

The React Router SSR is used **for SEO and the initial render only** (sitemap, robots,
search-engines, first paint, and cookie-based language resolution).

Most data requests must stay **client-side**:

- The home page seeds React Query via the SSR loader (so search engines get real content),
  then the client immediately refetches the full list (without stats) and takes over.
- Keep the client UX fluid: pagination/filters are client-side over the full cached list.
  The mini-chart stats are fetched client-side **per page** (`include_stats=true&ids=...`,
  only the servers displayed), cached per set of ids so going back to a page is instant.
- When optimizing the SSR payload (e.g. slimming the server list serialized into the HTML),
  only change what the loader returns — never move the data fetching to the server or
  remove the client-side refetch/fluidity.
- The server language must remain resolved server-side from the cookie/Accept-Language so
  the SSR HTML is rendered in the right language (no post-hydration flicker).