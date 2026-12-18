# Operations report dashboard

Reads saved reports from Supabase and shows one reporting period at a time: sales, project delivery and people
metrics, the AI executive summary, risks, recommended actions and data-quality notes.

It reads the `report_runs` table only. For each period it shows the most recent run.

## Run it locally

1. Copy `.env.example` to `.env`.
2. Fill in `VITE_SUPABASE_URL` (Project URL) and `VITE_SUPABASE_ANON_KEY` (the public anon or publishable key).
   Do not use the service_role or secret key. This app runs in the browser, so anything in it is visible to visitors.
3. Install and start:

```
npm install
npm run dev
```

Open the address it prints (usually http://localhost:5173).

## Deploy (Vercel or Netlify)

1. Push this folder to a GitHub repository. `.env` is ignored, so your keys are not committed.
2. Import the repository in Vercel or Netlify. Build command: `npm run build`. Output folder: `dist`.
3. Add the same two variables, `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, in the host's environment settings.
4. Deploy. After any change to those variables, redeploy.

## What it needs from Supabase

- Table `report_runs` with columns `id, created_at, period_label, period_start, period_end, metrics, insights, data_quality, model`.
- Row Level Security on, with a read-only policy for `anon`, and `grant select on table public.report_runs to anon;`.
- `run_cleaned_records` should have no policy for `anon`, so the public key cannot read individual records.

## Pages and features

- **Pages:** Overview, Sales, Project delivery, People operations and Data quality each have their own page. The address holds the page and the date range (for example `#/sales/2026-05-31_2026-06-30`), so a link opens exactly what was on screen.
- **Sidebar:** collapses to an icon rail on desktop. On phones the sidebar becomes a bottom tab bar, and the period and appearance controls sit behind the menu button at the top.
- **Dark mode:** light, dark, or match the device. The choice is remembered in the browser.
- **Charts:** built with Recharts. Hover for plain-English tooltips, click a legend row to hide a slice or series, and click a bar in the data-quality chart to filter the notes below it.
- **Plain English:** every figure has an (i) button that explains it in everyday words and how it is worked out. The Plain English switch in the top bar shows those explanations under every label. The wording lives in `src/lib/glossary.ts`.
- **Overview summary:** the AI text is split by department when it starts each part with "Sales:", "Delivery:" or "People Ops:". Otherwise it is shown as plain text.

## Periods

The top bar has three presets and a custom range. A custom range takes any start and end date inside the source data
(1 Jan 2025 to 30 Jun 2026). Each period shows its most recent saved report, and previously generated custom ranges are
listed under "Already generated". The selected period is kept in the address (`#start_end`), so a link opens the same
period.

If a period has no report yet, the page says so. With the optional webhook settings it offers a Generate button that
calls the n8n workflow and updates the page when the report appears in Supabase. Without them it tells you to run the
workflow with those dates.

## Optional: generate from the dashboard

Add `VITE_N8N_WEBHOOK_URL` (the Production URL of the workflow's Webhook node) and, optionally,
`VITE_N8N_WEBHOOK_TOKEN`. The dashboard sends a GET request with `start`, `end`, `label` and `token` query values.
Because these values ship to the browser, treat the webhook as public: validate the dates in the workflow, and know
that anyone with the address can start a run, which uses the AI model once.
