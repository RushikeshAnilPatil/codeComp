# Supabase, Google Login & Gemini AI Setup Guide

CodeComp works **100% locally in Solo Mode** with zero environment variables. Follow these steps whenever you're ready to enable **Google Login**, **Global Rankings**, **10-Player Real-Time Multiplayer**, and **AI-Generated Questions**.

---

## Step 1: Create a Free Supabase Project

1. Go to https://supabase.com/dashboard and click **New Project**.
2. Choose a name (e.g. `codecomp-campus`), set a strong database password, and pick the closest region (e.g. **Mumbai `ap-south-1`** for PW IOI Pune).
3. Once created, open **Project Settings → API** and copy:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon public key** → `VITE_SUPABASE_ANON_KEY`
   - **service_role secret key** → `SUPABASE_SERVICE_ROLE_KEY` (**NEVER prefix with `VITE_`!**)

---

## Step 2: Run the Database Migration

1. In your Supabase dashboard, open **SQL Editor → New Query**.
2. Copy the entire contents of [`supabase/migrations/001_codecomp_multiplayer.sql`](./supabase/migrations/001_codecomp_multiplayer.sql).
3. Paste it into the SQL Editor and click **Run**.

This creates all tables (`profiles`, `subject_stats`, `rooms`, `room_players`, `room_questions`, `room_question_secrets`, `room_submissions`, `match_history`), anti-cheat RLS policies, Realtime publication, and atomic `SECURITY DEFINER` RPCs.

---

## Step 3: Enable Google Login (OAuth)

1. Go to https://console.cloud.google.com/apis/credentials and create an **OAuth 2.0 Client ID** (Application type: **Web application**).
2. Under **Authorized redirect URIs**, add your Supabase callback URL:
   ```text
   https://<YOUR_PROJECT_REF>.supabase.co/auth/v1/callback
   ```
3. Copy the **Client ID** and **Client Secret**.
4. In Supabase Dashboard → **Authentication → Providers → Google**:
   - Toggle **Enable Google**.
   - Paste your Client ID & Client Secret and click **Save**.
5. In Supabase Dashboard → **Authentication → URL Configuration**:
   - Add **Redirect URLs**:
     - `http://localhost:5173/auth/callback`
     - `https://<your-vercel-app>.vercel.app/auth/callback`

---

## Step 4: Get a Gemini API Key

1. Visit https://aistudio.google.com/app/apikey and click **Create API Key**.
2. Save the key for `GEMINI_API_KEY`.
3. Default model is `gemini-3.5-flash-lite` (override anytime via `GEMINI_MODEL`).

---

## Step 5: Configure Environment Variables

### Local Development (`.env.local` — gitignored!)
Copy `.env.example` to `.env.local` and fill in your values:
```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=gemini-3.5-flash-lite
```

### Vercel Production
In **Vercel → Your Project → Settings → Environment Variables**, add all 5 variables above:
- `VITE_SUPABASE_URL` (client-safe)
- `VITE_SUPABASE_ANON_KEY` (client-safe)
- `SUPABASE_SERVICE_ROLE_KEY` (**server-only**)
- `GEMINI_API_KEY` (**server-only**)
- `GEMINI_MODEL` (`gemini-3.5-flash-lite`)

Redeploy once, then visit `https://<your-vercel-app>.vercel.app/api/health` to confirm:
```json
{ "ok": true, "supabaseConfigured": true, "geminiConfigured": true, "model": "gemini-3.5-flash-lite" }
```
