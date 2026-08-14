# NEXA — Personal AI Desktop Agent

> Voice-first personal AI desktop assistant. Designed to understand natural
> language, use tools, access approved services, and interact with the user's
> computer while keeping the user in control.

**NEXA is an AI agent, not a chatbot.** This repository currently contains
only the project foundation (Module 1). AI, voice, Gmail, tools, and automation
are **not implemented yet** — see [Status](#current-status).

## Current Status

- **Module 1 — Project Foundation**: ✅ Implemented
- AI / LLM, Voice (STT/TTS), Gmail, Tool system, Computer control, Browser
  automation, Memory, Additional integrations, Automation, Advanced agent, and
  Productionization are **planned for future modules and not yet built**.

## Tech Stack

- **Language**: TypeScript
- **Backend**: Node.js + Express
- **Frontend**: React + Vite
- **Shared**: TypeScript package for common types/contracts
- **Structure**: Local-first npm workspaces monorepo

## Project Structure

```
NEXA Agent/
├── package.json          # workspace root + dev scripts
├── tsconfig.base.json    # shared TS config
├── .env.example          # env template (no real secrets)
├── README.md
├── server/               # Express backend
│   └── src/
│       ├── index.ts      # entry / HTTP server
│       ├── config/       # env-based configuration
│       ├── routes/       # REST endpoints (health, status)
│       ├── services/     # status service
│       └── utils/        # error handling
├── client/               # React + Vite frontend
│   └── src/
│       ├── main.tsx
│       ├── App.tsx
│       ├── components/   # dashboard, status, connection, voice placeholder
│       ├── api/          # backend API client
│       └── hooks/        # backend health hook
└── shared/               # shared TypeScript types
    └── src/types.ts      # AssistantState, Health/Status contracts
```

## Install Dependencies

From the project root:

```bash
npm install
```

This installs dependencies for all workspaces (server, client, shared) via npm
workspaces.

## Run the Development Environment

Start both the backend and frontend concurrently:

```bash
npm run dev
```

- Backend: http://localhost:3001
- Frontend: http://localhost:5173

To run them separately:

```bash
npm run dev:server   # backend only
npm run dev:client   # frontend only
```

The frontend development server proxies `/api` requests to the backend, so no
manual CORS configuration is needed in the browser.

## Environment Variable Setup

Copy the example file and adjust if needed:

```bash
cp .env.example .env
```

| Variable        | Default               | Description                                  |
| --------------- | --------------------- | -------------------------------------------- |
| `PORT`          | `3001`                | Backend HTTP port                            |
| `CORS_ORIGINS`  | `http://localhost:5173` | Allowed CORS origins (comma-separated)     |
| `GEMINI_API_KEY`| _(empty)_             | Google Gemini API key (server-only, never exposed to the client) |
| `GEMINI_MODEL`  | `gemini-2.0-flash`    | Gemini model used for chat generation        |

> Do **not** commit a real `.env`. API keys and secrets belong to future
> modules and should never be placed in frontend code.

## API Endpoints

| Method | Path           | Description                          |
| ------ | -------------- | ------------------------------------ |
| GET    | `/api/health`  | Health check. Returns `{ status, service, timestamp }` |
| GET    | `/api/status`  | Reports NEXA running state (Idle).   |

Example:

```bash
curl http://localhost:3001/api/health
# => {"status":"ok","service":"nexa-server","timestamp":"..."}
```

The frontend calls `/api/health` and displays whether the backend is reachable,
with proper loading, online, and offline states.

## Human Setup Required

- Install [Node.js](https://nodejs.org/) (LTS, v18+).
- Run `npm install` once.
- (Future modules) Obtain API keys / OAuth credentials and add them to `.env`.

## Not Implemented (Future Modules)

Module 2 (AI Brain & Agent Core) is implemented and uses **Google Gemini**
(`GEMINI_API_KEY` / `GEMINI_MODEL`). The following remain intentionally
**absent** and are planned for future modules:

- Speech-to-text & text-to-speech
- Gmail / OAuth
- Tool & function calling
- Browser automation
- File-system / Windows automation
- Memory & database
- Scheduling & cloud deployment
- Authentication & autonomous actions
