import { type RouteConfig, index, route, layout } from "@react-router/dev/routes";

export default [
  layout("ui/layout/index.tsx", [
    index("pages/home/index.tsx"),
    route("server/:id", "pages/server-detail/index.tsx"),
    route("rankings/:ranking?", "pages/rankings/index.tsx"),
    route("compare", "pages/compare/index.tsx"),
    route("mcp", "pages/mcp/index.tsx"),
    route("account/*", "pages/account/index.tsx"),
    route("terms", "pages/Terms.tsx"),
    route("privacy", "pages/Privacy.tsx"),
    route("legal", "pages/LegalNotice.tsx"),
    route("*", "routes/catchall.tsx"),
  ]),
  route("dashboard", "pages/admin/index.tsx", { id: "dashboard" }),
  route("dashboard/:subview", "pages/admin/index.tsx", { id: "dashboard-subview" }),
  route("sitemap.xml", "routes/sitemap.ts"),
  route("server/:id/og.png", "routes/server-og-image.ts"),
  route("api/favicon/:id", "routes/favicon.ts"),
  route("robots.txt", "routes/robots.ts"),
] satisfies RouteConfig;
