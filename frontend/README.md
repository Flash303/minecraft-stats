# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is enabled on this template. See [this documentation](https://react.dev/learn/react-compiler) for more information.

Note: This will impact Vite dev & build performances.

## Outillage (Bun 1.5)

Pas d'ESLint, Prettier, Vitest ni `typescript` : tout passe par Bun, configuré dans `bunfig.toml`.

| Commande             | Outil            | Remplace                         |
| -------------------- | ---------------- | -------------------------------- |
| `bun run typecheck`  | `bun check`      | `tsc` (suit les `references`)    |
| `bun run lint`       | `bun lint`       | ESLint (`[lint]` de bunfig.toml) |
| `bun run format`     | `bun fmt`        | Prettier + plugin Tailwind       |
| `bun run test`       | `bun test`       | Vitest (`import … from "vitest"` reste valide) |
