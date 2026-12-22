# CodeComp — Campus Coding Arena (PW IOI Pune)

A fast, competitive, arcade-fighter-style campus coding practice web app built with **Vite + React + TypeScript + Tailwind CSS**.

Zero backend required. Zero environment variables required. 100% Vercel-ready static deployment.

## Features

- **Live 10-Player Real-Time Arena (Supabase + Gemini AI):** Google Login, persistent profiles, Elo-style campus ratings, anti-cheat server-side grading (`room_question_secrets` + `SECURITY DEFINER` RPCs), and original AI-generated LeetCode/HackerRank-style questions ramping Easy → Hard.
- **1v1 Code Duel:** Fighter HUD with animated HP bars, streak multipliers, critical hits, Boss/Sudden Death rounds (1.5x damage), and earned power-ups (`50/50 Scan`, `Time Freeze`, `Shield`).
- **Daily Campus Blitz:** Deterministic 8-question gauntlet seeded from the current IST date (`Asia/Kolkata`) with live countdown to midnight IST.
- **60s Bug Hunt & Output Race:** Rapid-fire arcade sprint focused on buggy lines and output tracing.
- **WhatsApp Challenge Links (Zero-Backend PvP):** Shareable URL-safe Base64 challenge links that replay the exact same question sequence and rival score to beat.
- **Local Pass & Play (Hotseat):** Two classmates compete turn-by-turn on one laptop.
- **Subject Dojo:** Untimed workbench filterable by subject, topic, difficulty, format, and bookmarked questions.
- **Multi-Language Execution Runners:**
  - **JavaScript:** Isolated Web Worker with a 1500 ms termination guard (handles infinite loops safely).
  - **HTML & CSS:** Live sandboxed `<iframe sandbox="">` Target vs. Your Preview with `DOMParser` & CSS rule assertions.
  - **Python:** Instant deterministic checker plus an opt-in lazy-loaded Pyodide WebAssembly toggle.
  - **Java:** Strict deterministic verification + dormant `remoteCompilerAdapter.ts` interface (only active if `VITE_COMPILER_API_URL` is configured later).
- **Web Audio API SFX:** Synthesized arcade sound effects with a persistent mute toggle.
- **5 Built-In Subjects (125 Verified Questions):** Python, HTML, CSS, JavaScript, and Java.
- **Plug-and-Play Extensible Registry:** See [CONTRIBUTING_SUBJECTS.md](./CONTRIBUTING_SUBJECTS.md).

## Local Development

```bash
npm install
npm run dev
```

## Validation & Build

```bash
npm run validate:subjects   # Audits subject registry, IDs, answers & bug-hunt line bounds
npm run typecheck           # Strict TypeScript check
npm run build               # Production Vite bundle into dist/
```

## Supabase, Google Login & Gemini AI Setup

Solo modes work immediately with **zero environment variables**. To enable Google Login, global rankings, 10-player real-time rooms, and AI-generated questions, follow [SUPABASE_SETUP.md](./SUPABASE_SETUP.md).

## Deploy to Vercel

1. Import `https://github.com/RushikeshAnilPatil/codeComp` in Vercel.
2. Settings:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Environment Variables:** None required
3. SPA routing is pre-configured via `vercel.json`.

## License / Credit

Built for campus coding battles at **PW IOI Pune**.
