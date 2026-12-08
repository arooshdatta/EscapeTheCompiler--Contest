# Escape The Compiler

A team coding race built around five timed algorithm vaults. Solve each room in your choice of Python, JavaScript, C++, or Java, collect team-specific vault codes, and assemble the final escape code.

**Live app:** [https://escapethecompiler-dsac.vercel.app](https://escapethecompiler-dsac.vercel.app)

[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Frontend-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com/)
[![Railway](https://img.shields.io/badge/Backend-Railway-0B0D0E?style=flat-square&logo=railway&logoColor=white)](https://railway.com/)

| **Landing / Hero Screen** |
|:---:|
| ![Landing and hero screen](docs/screenshots/landing-hero.png) |

*Landing page and event entry.*



## Core Features

### Five algorithm vaults

Each room has starter templates and hidden tests for Python, JavaScript, C++, and Java. The Debug Vault includes tailored, three-step hints for each language. When a saved draft is missing or empty, the play page hydrates the editor from the selected room’s language-specific starter template.

| # | Vault | API room ID | Challenge |
|---:|---|---|---|
| 1 | Debug Vault | `debug` | Repair a weighted checksum function |
| 2 | Signal Vault | `stack` | Find the first non-repeating character |
| 3 | Greedy Vault | `array` | Maximize profit from one buy and one later sell |
| 4 | Stack Vault | `graph` | Validate bracket nesting and matching |
| 5 | Cipher Vault | `cipher` | Decode a repeating-key backward letter shift |

The display names and API IDs are not identical for Signal, Greedy, and Stack; the IDs above are the ones used by the current API.

| **Active Vault Chamber** |
|:---:|
| ![Active vault chamber with code editor, hints, and run output](docs/screenshots/active-vault-chamber.png) |

*The active chamber combines the room prompt, language-aware editor, hints, and test feedback.*



### Team-specific vault codes

On a successful solve, the API reveals that team’s deterministic, 8-character HMAC-SHA256-derived code for the room. The five codes concatenate in vault order to form the 40-character final escape code. Codes are derived from the backend JWT secret and team/room IDs; they are not stored in added database columns. Keep `JWT_SECRET` stable for an event so previously revealed codes remain valid.

### Play-route proctoring

During an active game, the `/play` route requires browser fullscreen. A fullscreen exit or hidden tab is recorded through `fullscreenchange` and `visibilitychange`; the editor and run controls stay blocked until fullscreen is restored. Login, landing, leaderboard, and organizer pages do not use this gate.

| **Fullscreen Lock and Tab-Switch Warning** |
|:---:|
| ![Fullscreen lock and tab-switch warning overlay](docs/screenshots/proctoring-overlay.png) |

*The play-only overlay explains how to restore fullscreen and shows recorded violations.*



### Player and organizer experience

- Run the active room with `Ctrl+Enter` or `Cmd+Enter`; the shortcut prevents the default action and guards against duplicate in-flight runs.
- Room clears show an animated breach celebration and the newly revealed vault code.
- Test results and API errors are shown in the chamber UI.
- Responsive room navigation, timer, hints, score, and run controls support smaller screens.
- Organizers can manage the event, teams, and recent submissions from the standalone `/admin` page.

| **Final Escape Lock and Leaderboard** |
|:---:|
| ![Final escape lock and leaderboard](docs/screenshots/final-lock-leaderboard.png) |

*The final lock accepts the five revealed codes; the public leaderboard tracks team progress.*



| **Organizer Admin Panel** |
|:---:|
| ![Organizer admin panel](docs/screenshots/organizer-admin.png) |

*The organizer panel provides event controls, team management, and submission review.*

### Performance and reliability

- Synchronous FastAPI routes (including database and password-hashing work) use regular `def` handlers so FastAPI can run them in its worker thread pool.
- The code-run route remains asynchronous and uses a bounded `asyncio.Semaphore`; local execution is offloaded with `asyncio.to_thread`, while remote runner requests use an async HTTP client.
- The Supabase client uses pooled HTTP/1.1 connections (`http2=False`, 100 max connections, 50 keep-alive connections, 15-second timeout).
- Leaderboard reads are cached for three seconds and invalidated after writes and event reset.
- Vercel rewrites frontend paths to `index.html` so direct navigation and refreshes work with client-side routing.

These are concurrency and routing safeguards; deployment capacity still depends on the selected hosting plans, database, and runner.

## Architecture

| Layer | Technology | Location |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, CodeMirror | `frontend/`; deployed on Vercel |
| API and game services | Python, FastAPI, Pydantic | `backend/app/`; containerized by `backend/Dockerfile` |
| Persistence | Supabase Postgres; repository abstraction with explicit in-memory demo/test mode | `backend/app/repository.py`, `backend/app/memory_repository.py` |
| Code execution | Python, Node.js, C++ and Java runners; local mode or configured remote runner | `backend/app/services/runners/`, `backend/app/services/runner_client.py` |
| Schema changes | Ordered Postgres migrations | `supabase/migrations/` |

### Project structure

```text
.
├── README.md
├── vercel.json                 # Root Vercel services and /api routing
├── frontend/
│   ├── .env.example
│   ├── vercel.json             # SPA fallback to index.html
│   ├── package.json
│   └── src/
│       ├── components/         # Game, layout, leaderboard, teams, and UI
│       ├── hooks/               # Game state, countdown, runner, proctoring
│       ├── lib/                 # API, auth, editor hydration, helpers
│       ├── pages/               # Landing, login, play, admin, and directory pages
│       ├── routes.tsx
│       └── types/
├── backend/
│   ├── .env.example
│   ├── Dockerfile
│   ├── main.py                 # Uvicorn entry point
│   ├── requirements.txt
│   ├── app/
│   │   ├── content/rooms.py    # Room prompts, templates, hints, and tests
│   │   ├── routers/            # Auth, game, admin, rooms, teams, leaderboard
│   │   ├── services/           # Game rules, scoring, codes, and runners
│   │   ├── config.py
│   │   ├── repository.py
│   │   └── schemas.py
│   ├── scripts/seed_event.py
│   └── tests/
└── supabase/
    └── migrations/              # 0001_init.sql through 0007_*.sql
```

## API Reference

All listed paths are mounted by the FastAPI app. Team and organizer endpoints require a bearer token of the matching role; public endpoints do not require authentication.

| Method | Path | Access | Purpose |
|---|---|---|---|
| `GET` | `/` | Public | API name and links to docs and health |
| `GET` | `/api/health` | Public | Health and repository status |
| `POST` | `/api/auth/register` | Public | Register a team |
| `POST` | `/api/auth/login` | Public | Sign in a team |
| `POST` | `/api/auth/organizer` | Public | Organizer sign-in |
| `GET` | `/api/auth/me` | Team | Current team profile |
| `GET` | `/api/rooms` | Team | Visible room catalogue and starter code |
| `GET` | `/api/game/state` | Team | Team progress and solved-room codes |
| `POST` | `/api/game/rooms/{room_id}/open` | Team | Open a room |
| `POST` | `/api/game/rooms/{room_id}/reattempt` | Team | Restart an eligible room attempt |
| `POST` | `/api/game/rooms/{room_id}/focus` | Team | Focus a room timer |
| `POST` | `/api/game/rooms/pause` | Team | Pause focused room progress |
| `POST` | `/api/game/rooms/{room_id}/run` | Team | Run code against room tests |
| `POST` | `/api/game/rooms/{room_id}/hint` | Team | Request the next available hint |
| `POST` | `/api/game/final` | Team | Validate the assembled escape code |
| `GET` | `/api/leaderboard` | Public | Event leaderboard |
| `GET` | `/api/teams` | Public | Team directory |
| `GET` | `/api/teams/{team_id}` | Public | Team progress detail |
| `GET` | `/api/admin/teams` | Organizer | List teams |
| `POST` | `/api/admin/teams` | Organizer | Create a team |
| `PATCH` | `/api/admin/teams/{team_id}` | Organizer | Update team details |
| `POST` | `/api/admin/teams/{team_id}/reset` | Organizer | Reset one team |
| `DELETE` | `/api/admin/teams/{team_id}` | Organizer | Delete one team |
| `GET` | `/api/admin/event` | Organizer | Read event settings |
| `POST` | `/api/admin/event/start` | Organizer | Start or resume the event |
| `POST` | `/api/admin/event/pause` | Organizer | Pause the event |
| `POST` | `/api/admin/event/reset` | Organizer | Reset the event and teams |
| `GET` | `/api/admin/submissions` | Organizer | Review recent submissions |

Interactive OpenAPI docs are served at `/docs` when the backend is running.

## Local Development

### Requirements

- Python 3.10 or newer (the production Dockerfile uses Python 3.13).
- Node.js and npm.
- For backend local execution, Python, Node.js, a C++ compiler (`g++`), and a Java JDK (`javac`). The provided Docker image installs the native compilers.

### 1. Configure and start the backend

From the repository root, create a virtual environment, install dependencies, and copy the example settings:

```bash
cd backend
python -m venv .venv
# macOS/Linux
source .venv/bin/activate
# Windows PowerShell: .venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
cp .env.example .env
```

For local development without Supabase, set `REPOSITORY=memory` and `RUNNER_MODE=local` in `backend/.env`. Memory mode seeds a demo event; its data disappears when the backend restarts. Do not use memory mode for production. Alternatively, configure Supabase and apply migrations `supabase/migrations/0001_init.sql` through `0007_room_reattempt_penalty.sql` in order. The normal backend configuration requires a JWT secret at least 32 characters long and an organizer passcode at least 12 characters long.

Start the API from the `backend/` directory:

```bash
python main.py
```

The API listens on `http://127.0.0.1:8000`; docs are at `http://127.0.0.1:8000/docs` and health is at `http://127.0.0.1:8000/api/health`.

For a Supabase-backed event, create the event once after migrations are applied:

```bash
python scripts/seed_event.py --name "Escape The Compiler" --slug "event-slug" --passcode "$EVENT_PASSCODE"
```

Run this from `backend/`. The current team registration route does not ask for or validate an event join passcode; `--passcode` is stored with the event record. Team registration currently collects a team name, six-digit PIN, and member roster. The organizer passcode is configured separately with `ORGANIZER_PASSCODE`.

### 2. Start the frontend

In a second terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Vite serves the app at `http://localhost:5173` and proxies `/api` requests to `http://127.0.0.1:8000`. Keep `VITE_API_URL` empty for this local proxy setup.

### Environment variables

The examples below describe `backend/.env.example` and `frontend/.env.example`. Use real values only in local ignored `.env` files or hosting secrets. Never put backend credentials in Vite variables.

| Variable | App | Purpose / requirement | Example |
|---|---|---|---|
| `SUPABASE_URL` | Backend | Supabase project URL; required when `REPOSITORY=supabase` | `https://<project-ref>.supabase.co` |
| `SUPABASE_SECRET_KEY` | Backend | New Supabase server secret key; accepted as an alternative to the service-role key | `<server-side-secret-key>` |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend | Legacy server-side service-role key; provide this or `SUPABASE_SECRET_KEY` for Supabase mode | `<server-side-service-role-key>` |
| `JWT_SECRET` | Backend | Token-signing secret; at least 32 characters outside memory mode. Keep stable during an event because room codes derive from it. | Generate privately; do not commit |
| `JWT_TTL_HOURS` | Backend | Team and organizer token lifetime; default `12` | `12` |
| `ORGANIZER_PASSCODE` | Backend | Organizer login passcode; at least 12 characters outside memory mode | Set privately; do not commit |
| `CORS_ORIGINS` | Backend | Comma-separated browser origins allowed by the API | `http://localhost:5173` |
| `REPOSITORY` | Backend | `supabase` for persistence (default) or explicit `memory` for local demo/test use | `supabase` |
| `NODE_BINARY` | Backend | Node executable used by the JavaScript runner; default `node` | `node` |
| `RUNNER_URL` | Backend | Base URL for the configured remote runner; required only in remote mode, which posts to `/run` | `https://<runner-host>` |
| `RUNNER_MODE` | Backend | `remote` by default; set `local` to execute with the backend’s installed language runtimes | `remote` |
| `MAX_CONCURRENT_RUNS` | Backend | Maximum simultaneous submissions handled by this API process; default `4` | `4` |
| `VITE_API_URL` | Frontend | Optional API base URL; leave empty for local Vite proxy or same-origin Vercel routing | `https://<backend-host>` |
| `DEMO_EVENT_PASSCODE` | Backend | Used to seed the in-memory demo event’s stored passcode hash; the current registration route does not request or validate an event join code | Leave empty for local memory mode |
| `FINAL_CODE`, `FINAL_WORD` | Backend example only | Legacy example entries; ignored by current settings and game logic (the final code is team-derived) | Leave empty |

`SUPABASE_URL` and a server-side Supabase key are required when using Supabase mode; the backend fails fast if they are missing or the database cannot be reached. Never expose either Supabase key to the frontend.

## Tests and Verification

Run from the repository root:

```bash
cd backend
pytest

cd ../frontend
npm run typecheck
npm test
npm run build
```

The current suite contains 60 backend tests and 28 frontend tests across eight frontend test files.

## Deployment

### Frontend on Vercel

Deploy `frontend/` as the Vite frontend. Its [`frontend/vercel.json`](frontend/vercel.json) rewrites unmatched paths to `/index.html`, preserving client-side routes after refresh. The root [`vercel.json`](vercel.json) also defines frontend/backend services and routes `/api/*` to the backend service when deploying the repository as a Vercel multi-service project.

If the frontend calls a separately hosted API, set `VITE_API_URL` to that API’s public base URL before the frontend build. If using the root Vercel routing, leave it empty so the browser uses same-origin `/api`.

### Backend on Railway

Deploy the backend with [`backend/Dockerfile`](backend/Dockerfile), which installs Python, Node.js, g++, and a JDK and selects local runner mode. Configure the service with Supabase credentials, a stable `JWT_SECRET`, an `ORGANIZER_PASSCODE`, `REPOSITORY=supabase`, `RUNNER_MODE=local`, and `PORT=8000` to match the image’s Uvicorn command.

For a separate Railway backend and Vercel frontend, set `VITE_API_URL` to the Railway API’s public URL and set backend `CORS_ORIGINS` to include the deployed frontend origin:

```text
CORS_ORIGINS=https://escapethecompiler-dsac.vercel.app
VITE_API_URL=https://<your-railway-service-domain>
```

Add any local or preview frontend origins only when they should be allowed to call the API. Apply the Supabase migrations and create an event before opening registration.

---

<p align="center">Made with ❤️ and creativity by <strong>Aroosh Datta</strong></p>
