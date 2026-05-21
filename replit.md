# K&S Solar Energy

Mobile app for K&S Solar Energy — customers can monitor their inverter status and book solar panel washing services.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/ks-solar run dev` — run the Expo mobile app
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Mobile: Expo (React Native) with Expo Router
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/ks-solar/` — Expo mobile app
- `artifacts/api-server/` — Express API server
- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth)
- `lib/api-client-react/src/generated/` — Auto-generated React Query hooks
- `lib/api-zod/src/generated/` — Auto-generated Zod schemas
- `lib/db/src/schema/index.ts` — Database schema (bookings table)

## Architecture decisions

- Inverter status uses WebView (react-native-webview) to load each brand's official monitoring portal — no inverter APIs needed.
- Bookings stored in PostgreSQL via Drizzle ORM; API uses generated Zod validators.
- OpenAPI spec is the single source of truth — always update `openapi.yaml` first, then run codegen before touching the frontend.
- setBaseUrl called at module level in _layout.tsx using `EXPO_PUBLIC_DOMAIN` env var for correct proxy routing.

## Product

- **Inverter Status**: Select inverter brand (Livoltek, Solis, GoodWe, Huawei, Growatt, SolarEdge, Fronius, Deye/Solarman) → WebView opens manufacturer's monitoring portal. No credentials stored in app.
- **Solar Panel Washing Booking**: Form with customer name, phone, address, city, panel count, panel type, preferred date & time slot, notes. Submitted to backend.
- **My Orders**: View all submitted booking requests with status (pending/confirmed/completed/cancelled), filterable by status.
- **Home**: Brand dashboard with service cards and booking stats.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- Always run codegen after changing `openapi.yaml`: `pnpm --filter @workspace/api-spec run codegen`
- After running codegen, restart the Expo workflow — Orval cleans the output folder before regenerating, which causes a transient Metro hot-reload crash if the bundler is running during the clean step.
- react-native-webview version may show compatibility warning — it works fine in Expo Go.
- WebView on web (browser preview) shows a placeholder message since WebView isn't supported in browser.
- Never use `Link asChild` with style arrays — crashes on web. Use `router.push()` instead.
- All Haptics calls must be guarded with `if (Platform.OS !== "web")` — Haptics API doesn't exist on web.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
