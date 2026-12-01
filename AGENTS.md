# Escape the Compiler — Agent Guidelines

## Stack & Architecture
- **Backend:** Python, FastAPI (`backend/app`), Supabase Postgres (`supabase/migrations`), Pytest (`backend/tests`).
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS (`frontend/src`).

## Hard Rules
- Never silently fall back to `MemoryRepository` in production; fail fast if Supabase is misconfigured or unreachable.
- Never hardcode secrets, default JWT keys, or puzzle answers in source code or placeholders.
- Never edit already-applied SQL migrations (`0001_init.sql`); always create new numbered migrations.
- Maintain clean, minimal, readable code without bloated abstractions.
- Update or add corresponding tests whenever changing backend routes, schemas, or services.

## Verification Commands
- Backend tests: `cd backend && pytest`
- Frontend typecheck: `cd frontend && npm run typecheck`
- Frontend tests & build: `cd frontend && npm test && npm run build`