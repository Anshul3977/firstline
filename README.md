# Firstline

**Live demo:** https://firstline-self.vercel.app (dry-run only, no accounts or keys)  
**Methodology doc:** https://docs.google.com/document/d/1elyA4Z1uTftXVunoRDAHpXaIne6gsi11ar0Bkab62jE (a copy is in [METHODOLOGY.md](METHODOLOGY.md))

A startup outreach workspace for a CS student or graduate in India. Review CV facts, rank 81 founders at 40 startups, inspect the sources, edit a grounded email, log a self-test and track follow-ups. The default runs without keys or a database.

`Background → People → Emails → Tracker`

## Run locally

Use Node.js 22 or newer.

```sh
npm ci
npm run dev
npm test
npm run lint
npm run build
```

Open [localhost:3000](http://localhost:3000). Select **Try with sample CV**, review the fictional facts, then select **Find people**. Open a founder profile, draft an email, and select **Send test** to record a dry run. The tracker supports manual status changes and follow-up dates.

## Environment

All variables are optional for the default demo. Copy `.env.example` to `.env.local` to enable a provider.

| Variable | Meaning |
| --- | --- |
| `LLM_PROVIDER` | `none` (default), `ollama`, or `groq` |
| `OLLAMA_URL`, `OLLAMA_MODEL` | Defaults to local Ollama at `http://127.0.0.1:11434` and `qwen2.5:3b` |
| `GROQ_API_KEY`, `GROQ_MODEL` | Server-side key and optional model override, default `qwen/qwen3.8-27b` |
| `SEND_MODE` | `dry-run` (default) or `smtp` |
| `TEST_RECIPIENT` | Your own test mailbox. Required for SMTP and must equal `SMTP_USER` |
| `TEST_SEND_TOKEN` | Private token typed into the email editor in SMTP mode |
| `SMTP_HOST`, `SMTP_PORT` | SMTP server and port, default 465 for TLS. Port 587 uses STARTTLS |
| `SMTP_USER`, `SMTP_PASS` | Test inbox login and app password or test SMTP credentials |

For a private local SMTP test, use a mailbox you control, such as Gmail with an app password. The server ignores recipient fields from the browser and uses a fixed SMTP envelope. The standard Vercel demo uses dry-run mode.

## Architecture

Next.js App Router, TypeScript and Tailwind handle the web app. Node API endpoints are `POST /api/parse`, `/api/rank`, `/api/generate`, `/api/mx` and `/api/test-send`. The corpus is [data/startups.json](data/startups.json). The optional model receives excerpts and can select approved wording. MX checks only use the hostname of the selected directory company.

The browser stores the reviewed profile, drafts and tracker in localStorage. Clearing site data removes them. Postgres/Supabase with authentication would add sync and access controls. The app reads the first 12 pages of a text PDF up to 3.8 MB, with paste as an alternative.

## Vercel Hobby

1. Import the repository in Vercel and select the **Next.js** preset.
2. Set the root to the directory containing this README and `package.json`.
3. Choose an available Node LTS version at or above 22. Use the default build command and leave environment variables unset for the demo.
4. Deploy and follow the sample CV flow. The deployment needs no external database or model key.

## Screenshots

| Screen | File |
| --- | --- |
| Background | [background.png](docs/screenshots/background.png) |
| People | [people.png](docs/screenshots/people.png) |
| Emails | [emails.png](docs/screenshots/emails.png) |
| Tracker | [tracker.png](docs/screenshots/tracker.png) |

[Methodology](METHODOLOGY.md) · [Submission note](SUBMISSION_NOTE.md) · [Sourcing notes](scripts/README.md)
