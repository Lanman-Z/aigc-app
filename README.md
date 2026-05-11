# AIGC App

AIGC App is a local Next.js workspace for a simple Chat/AIGC conversation UI.
The current frontend runs fully in the browser and stores conversations in
`localStorage`. The Python backend is a small FastAPI placeholder kept for the
next integration step.

## What It Does

- `Chat` mode: normal conversation flow with a simulated assistant reply.
- `AIGC` mode: placeholder workflow for later image, video, or content generation.
- Conversation history persists in the same browser through `localStorage`.
- No real model or generation provider is connected yet.

## Directory Structure

```text
aigc-app/
|-- app/
|   |-- page.tsx          # Main Chat/AIGC client UI and local history logic
|   |-- layout.tsx        # Root HTML shell and page metadata
|   |-- globals.css       # Tailwind import and global UI styles
|   `-- favicon.ico       # Browser tab icon
|-- backend/
|   |-- main.py           # FastAPI placeholder API
|   |-- requirements.txt  # Python backend dependencies
|   `-- README.md         # Backend-only quick notes
|-- AGENTS.md             # Project notes for coding agents
|-- CLAUDE.md             # Compatibility pointer to AGENTS.md
|-- eslint.config.mjs     # ESLint config for Next.js and TypeScript
|-- next.config.ts        # Next.js config entry point
|-- package.json          # Frontend scripts and npm dependencies
|-- package-lock.json     # Locked npm dependency versions
|-- postcss.config.mjs    # Tailwind/PostCSS config
`-- tsconfig.json         # TypeScript config
```

Notes:

- `lib/` is not present because there are no shared helpers yet. Create it only
  when shared frontend code is actually needed.
- `public/` is not present because the default Next.js template SVGs are unused.
  Add it back later if the app needs static assets.
- `.next/`, `node_modules/`, `next-env.d.ts`, Python caches, and local virtual
  environments are generated locally and ignored by Git.

## Frontend Usage

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

`npm run dev` uses webpack for local development. This avoids a Turbopack HMR
panic seen on Windows where the browser keeps reloading and reports a failed
`[turbopack]` chunk.

If you specifically want to retry Turbopack later:

```bash
npm run dev:turbo
```

Open:

```text
http://localhost:3000
```

If Next reports that another dev server is already running, stop the listed PID:

```powershell
taskkill /PID <PID> /F
```

Production build check:

```bash
npm run build
```

Lint check:

```bash
npm run lint
```

## Backend Usage

The backend is not connected to the frontend yet. It is only a starting point for
future API integration.

Create and activate a Python 3.12 environment:

```bash
conda create -n aigc-app python=3.12
conda activate aigc-app
```

Install backend dependencies:

```bash
pip install -r backend/requirements.txt
```

Start FastAPI:

```bash
uvicorn backend.main:app --reload --host 127.0.0.1 --port 8000
```

Available placeholder endpoints:

- `GET /health`
- `POST /api/reply`

## Submit Checklist

Before committing:

```bash
npm run lint
npm run build
git status --short
```

Make sure `backend/` is staged if you want to include the placeholder API:

```bash
git add -A
```
