# Antigravity 2.0 & Antigravity IDE Development Context: HOSTAFRICA HCode Unified Edition

Development and continuous integration are orchestrated using **Google Antigravity 2.0** and the **Antigravity IDE**. Shogun Projects runs as a **unified single-service container on HOSTAFRICA HCode** (South Africa PaaS), serving the React 19 Vite SPA, Express REST API, Socket.io WebSockets, and bounded in-process BullMQ workers alongside **HCode Managed PostgreSQL 16+**, **HCode Managed Redis 7+**, and **Cloudflare R2**.

---

## Architectural Stack Matrix (Unified Single-Service HCode Edition)

| Architectural Tier | Selected Technology Stack | Operational Responsibilities |
| :--- | :--- | :--- |
| **Hosting & Runtime** | HOSTAFRICA HCode (Docker `node:20-alpine`, `Africa/Johannesburg`) | Single lightweight production container (`node --max-old-space-size=1024 dist/index.js`) running as non-root `node` user with graceful `SIGTERM`/`SIGINT` shutdown. |
| **Client Interface** | React 19, TypeScript (strict mode), Vite, Tailwind CSS | Compiled to `/app/dist` and served by Express with `compression`, immutable caching on `/assets/*` (`1y`), and `no-cache, no-store, must-revalidate` on `sw.js`, `manifest.webmanifest`, and `index.html`. |
| **State & Networking** | React Context API, TanStack Query, Axios (`/api/v1`), Socket.io | Same-origin SPA-to-API communication and WebSockets with unified CORS allowing same-origin requests and configured `APP_URL` custom domains. |
| **Backend REST API** | Node.js, Express.js (TypeScript) | Handles `/api/v1/*` routing, multi-tenant isolation, RBAC/JWT validation, static SPA hosting with extensionless deep-link fallback, and Socket.io gateway. |
| **Database & Identity** | HCode Managed PostgreSQL 16+ (Prisma ORM) | Relational persistence, Row-Level Security (RLS), JSONB indexing, `connection_limit=10` enforced in `env.ts`, and automated rolling migrations via `npm run start:prod`. |
| **Queue & Cache Layer** | HCode Managed Redis 7+ / BullMQ (in-process) | Bounded in-process BullMQ workers (`RUN_WORKERS_IN_PROCESS=true`, `WORKER_CONCURRENCY=2`) with clean pause/close draining on shutdown. |
| **Object Storage** | Cloudflare R2 (S3-compatible) | Tenant-isolated encrypted object storage via pre-signed URLs (`tenants/${tenantId}/${module}/...`). |
| **Agentic Orchestration** | Google Antigravity 2.0, Antigravity IDE | Drives multi-agent coding, TDD gates, schema generation, UI visual verification, and automated build verification. |

---

## Multi-Tenancy & Security Directives

1. **Strict Multi-Tenant Isolation**: Every API endpoint and database query MUST validate JWT tokens and enforce tenant boundaries using `tenantId`.
2. **Role & Admin Authorization**: Privileged administrative and settings operations require `isTenantAdmin: true` or verified role permissions validated via token middleware.
3. **Database Connection Pooling**: `DATABASE_URL` automatically appends `connection_limit=10` when unspecified in `server/src/config/env.ts` to protect HCode Managed PostgreSQL pools.
4. **SPA Deep Linking**: Express serves `index.html` (`Cache-Control: no-cache, no-store, must-revalidate`) for extensionless `GET` requests outside `/api` and `/socket.io`, returning `404` JSON for missing static assets and unknown API routes.
5. **Graceful Rolling Deploys**: Run database migrations via the dedicated Docker `migrator` target (`docker build --target migrator ...` → `npx prisma migrate deploy`) or `npm run start:prod` (outside the pruned `runner` image), and `server/src/index.ts` drains HTTP, Socket.io, BullMQ workers, Prisma, and Redis within 10 seconds on `SIGTERM`/`SIGINT`.

---

## Operational Control Model

Developers maintain optimal control by dual-wielding the standalone **Antigravity 2.0 Desktop application**—functioning as a central command center for parallel multi-agent background tasks—alongside the **Antigravity IDE** for active source-code editing.

| Platform Surface | Antigravity 2.0 Standalone Desktop Application | Antigravity IDE Development Environment |
| :--- | :--- | :--- |
| **Primary Operational Role** | High-level agent command center and multi-agent orchestration hub | Direct source-code editing, active workspace navigation, and inline completion |
| **Context Boundary** | Operates across multi-folder "Projects" spanning disjointed repositories | Operates strictly within a single open development workspace directory |
| **Interaction Modalities** | Asynchronous scheduled tasks, JSON event hooks, parallel sub-agents | Inline tab completions, terminal execution panels, visual artifact review screens |
| **Ideal Workload** | Long-running background refactoring, environment setups, and system builds | Targeted feature implementation, bug fixing, and real-time code iteration |
