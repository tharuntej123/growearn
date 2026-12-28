# GrowEarn

[![CI](https://github.com/tharuntej123/growearn/actions/workflows/ci.yml/badge.svg)](https://github.com/tharuntej123/growearn/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6)
![PostgreSQL + pgvector](https://img.shields.io/badge/PostgreSQL-16%20%2B%20pgvector-336791)
![License](https://img.shields.io/badge/license-all%20rights%20reserved-lightgrey)

**One platform that takes a person from learning a skill to getting paid for it.**
GrowEarn connects learners, mentors, freelancers and hiring companies, and uses AI to keep the path between them short: a personal learning roadmap, courses and mentors to follow it, then freelance work and jobs to apply it.

## Contents

- [What it does](#what-it-does)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Project structure](#project-structure)
- [Testing and CI](#testing-and-ci)
- [Security](#security)
- [Deployment notes](#deployment-notes)
- [Known limitations](#known-limitations)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [License](#license)

## What it does

Five roles share one account system, and each gets its own workspace.

| Role | Workspace | What they can do |
| :--- | :--- | :--- |
| Learner | `/learner/dashboard` | Get an AI career roadmap, search and enroll in courses, request mentorship, track progress |
| Mentor | `/mentor/dashboard` | Publish courses, set a profile and rate, answer mentorship requests |
| Freelancer | `/freelancer/dashboard` | Browse jobs, apply or send proposals, follow application status |
| Company | `/company/dashboard` | Post jobs, review applicants, search the candidate directory (after admin verification) |
| Admin | `/admin/dashboard` | Manage users, courses and jobs, reconcile payments, read the audit log |

Shared across roles: a community feed, direct messages, notifications, and a profile with skills, education and a resume.

## How it works

```mermaid
flowchart LR
    Browser["Browser<br/>Next.js 16 + React 19"] --> API["Next.js API routes<br/>middleware: session + role checks"]
    API --> DB[("PostgreSQL 16<br/>Prisma + pgvector")]
    API --> LLM["Groq LLM<br/>llama-3.3-70b"]
    API --> Embed["Ollama<br/>BGE-M3 embeddings"]
    API -- "HMAC-signed requests" --> Agents["CrewAI service<br/>Python 3.11 + FastAPI"]
    Agents --> Tavily["Tavily web search"]
    API --> Pay["Cashfree payments<br/>INR"]
    Pay -- "signed webhooks" --> API
```

Code is layered the same way everywhere: `route.ts` calls a controller, which calls a service, which calls a repository, which talks to Prisma.

**Search and recommendations.** Courses, mentors and jobs are embedded with BGE-M3 (1024 dimensions) and stored in pgvector. A query runs a vector search (HNSW index) and a PostgreSQL full-text search, then merges both result lists with Reciprocal Rank Fusion. If the embedding service is down, search falls back to keyword ranking instead of failing.

**Career roadmaps.** A separate Python service runs a researcher, a planner and a reviewer agent (CrewAI). The researcher uses Tavily to ground the plan in current sources. The Next.js app and this service authenticate each other with a shared secret.

**Payments.** Course and mentorship payments go through Cashfree in INR. The server creates the order, verifies the payment with Cashfree, and only then grants access. Webhooks are verified with an HMAC-SHA256 signature and a timestamp window, and each event is processed once.

## Tech stack

| Area | Technology |
| :--- | :--- |
| Web | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| API and data | Next.js route handlers, Prisma 6, PostgreSQL 16 with pgvector, Zod |
| Auth | Google OAuth 2.0 (OpenID Connect), signed session cookies (`jose`) |
| AI | LangChain, Groq, BGE-M3 on Ollama, CrewAI 0.86, Tavily |
| Payments | Cashfree Payments (API version 2023-08-01) |
| Tests | tsx test suites, Playwright, pytest |
| Delivery | Docker Compose, GitHub Actions |

## Quick start

### Run everything with Docker

You need Docker with Compose. The first start downloads the BGE-M3 embedding model, which is large (over 1 GB), so allow a few minutes.

```bash
git clone https://github.com/tharuntej123/growearn.git
cd growearn
cp .env.example .env
```

Open `.env` and set at least these three values (generate each with `openssl rand -hex 32`):

```
POSTGRES_PASSWORD=
AUTH_SECRET=
INTERNAL_SERVICE_KEY=
```

Then start the stack:

```bash
docker compose up -d --build
```

The app is at <http://localhost:3000>. Check it with `curl http://localhost:3000/api/health`.

Compose starts PostgreSQL, the embedding service, a one-time model download, a one-time migration job, the agents service, and the app. Migrations run automatically.

To sign in you need Google OAuth credentials; see [Configuration](#configuration).

### Run locally for development

Requirements: Node.js 20 or newer, PostgreSQL 16 with the `pgvector` extension (or start only the database with `docker compose up -d postgres`).

```bash
npm install
cp .env.example .env              # set DATABASE_URL, AUTH_SECRET, INTERNAL_SERVICE_KEY
npx prisma migrate deploy
npm run seed:reference            # skills and other reference data
npm run dev
```

The agents service is optional for most features. To run it:

```bash
cd agents
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env              # same INTERNAL_SERVICE_KEY as the app
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

For demo data, run `npm run seed`. It refuses to run when `APP_ENV=production`.

## Configuration

`.env.example` lists every variable with comments. The ones you will touch first:

| Variable | Needed for | Notes |
| :--- | :--- | :--- |
| `DATABASE_URL` | Everything | PostgreSQL with pgvector |
| `AUTH_SECRET` | Sessions | At least 32 characters |
| `INTERNAL_SERVICE_KEY` | App to agents calls | At least 32 characters; same value in both services |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Signing in | Add `http://localhost:3000/api/auth/callback/google` as an authorized redirect URI (use your own domain in production) |
| `GROQ_API_KEY` | AI answers | Without it, AI features return a degraded, database-only answer |
| `TAVILY_API_KEY` | Roadmap research | Optional |
| `CASHFREE_CLIENT_ID`, `CASHFREE_CLIENT_SECRET` | Payments | Use `CASHFREE_ENVIRONMENT=sandbox` while testing |
| `ADMIN_BOOTSTRAP_EMAIL` | First admin | If there are no admins, this email becomes admin on first sign-in |
| `STORAGE_PROVIDER` | Resume uploads | Keep `local` (see [Deployment notes](#deployment-notes)) |

## Project structure

```
growearn/
├── src/
│   ├── app/            Next.js pages and API routes (src/app/api/**)
│   ├── components/     React UI, grouped by feature
│   ├── context/        React context providers
│   ├── controllers/    Parse the request, call services, build the response
│   ├── services/       Business logic (payments, auth, storage, ...)
│   ├── repositories/   Database access through Prisma
│   ├── validators/     Zod request schemas
│   ├── lib/            Shared infrastructure: auth, env, prisma, rate limiter, ai/
│   └── types/          Shared TypeScript types
├── prisma/             Schema, migrations, seed scripts
├── agents/             Python CrewAI service
├── tests/              unit/ (no database), integration/ (needs Postgres), live/ (needs AI services)
├── e2e/                Playwright browser tests
├── scripts/            Operational scripts (re-embed, session invalidation, demo reset)
├── docs/               Architecture, payments, AI, security, deployment, decisions
└── Dockerfile, docker-compose.yml
```

## Testing and CI

```bash
npm run typecheck      # TypeScript
npm run lint           # ESLint
npm run test:unit      # fast tests, no database or network
npm test               # integration suite (needs Postgres + pgvector and seeded data)
npm run test:e2e       # Playwright browser tests
pytest agents/tests -v # agents service
```

GitHub Actions (`.github/workflows/ci.yml`) starts PostgreSQL with pgvector, applies migrations, seeds test data, then runs typecheck, lint, the unit and integration suites, the agents tests, a Docker build, a production build, and the Playwright tests.

## Security

- **Sessions.** A signed, `HttpOnly` cookie backed by a session record in the database, so sessions can be revoked. Cookies are `Secure` in production.
- **Access control.** Role checks run in middleware and again in every API handler. Candidate search is limited to verified companies and admins, and every directory search is written to the audit log.
- **Request safety.** Cross-site writes are blocked with an origin check. Inputs are validated with Zod. Rate limits are tiered, and the sensitive ones (sign-in, payments, AI) refuse requests when the limiter cannot reach its store instead of letting them through.
- **Payments.** Access is granted only after server-side verification. Webhooks need a valid signature, are checked for replay, and are processed once per event.
- **Uploads.** Type allowlist, content (magic byte) check, size limit, sanitized file names, and no path traversal. Downloads use short-lived signed links.
- **AI.** User text is sanitized before it reaches a prompt. The agents service rejects calls without the shared secret, using a constant-time comparison.

See [docs/security.md](docs/security.md) and [docs/DECISIONS.md](docs/DECISIONS.md) for details.

## Deployment notes

- **Secrets.** `docker-compose.yml` refuses to start without `POSTGRES_PASSWORD`, `AUTH_SECRET` and `INTERNAL_SERVICE_KEY`.
- **Uploads.** `STORAGE_PROVIDER=local` writes to `/app/storage`, which Compose mounts as a persistent volume. Run a single app instance or share that volume. The S3, R2 and GCS providers are not production-ready (see below).
- **HTTPS.** Run behind a TLS-terminating proxy. Cookies are marked `Secure` in production, and `NEXT_PUBLIC_APP_URL` must be your real `https://` address.
- **Vercel.** See [docs/vercel-deployment.md](docs/vercel-deployment.md). Local-disk uploads do not work on Vercel.
- **Health.** `GET /api/health` reports database connectivity.

## Known limitations

- Cloud storage providers (`s3`, `r2`, `gcs`) do not sign their requests yet and fail with a clear error. Use local storage until they are implemented.
- Sign-in on the website is Google only. Email and password endpoints exist in the API but are not part of the login page.
- Login is rate limited per IP address, with no per-account lockout yet.
- Jobs default to USD while courses and mentorship are priced in INR.

## Documentation

| Document | Covers |
| :--- | :--- |
| [Architecture](docs/architecture.md) | System design, layers, data model |
| [Payments](docs/payments.md) | Cashfree orders, webhooks, refunds, reconciliation |
| [AI and search](docs/ai.md), [AI flow](docs/ai-flow.md) | Embeddings, retrieval, request flow |
| [Agents](docs/agents.md) | The CrewAI service |
| [Security](docs/security.md) | Auth, sessions, rate limiting |
| [Decisions](docs/DECISIONS.md) | Why things are built the way they are |
| [Benchmarks](docs/benchmarks.md) | Retrieval performance measurements |
| [Vercel deployment](docs/vercel-deployment.md) | Deploying on Vercel |

## Contributing

This is a personal project and the code is source-available for reading (see License), so outside contributions are not being accepted at the moment. If you spot a bug or a security problem, please open an issue.

For the maintainer, a few habits keep history readable:

- Work on a branch and open a pull request. Do not commit to `main`.
- Write commit subjects as short, plain sentences in the imperative: `Fix duplicate job applications`, not `fix: comprehensive remediation`.
- Use the body to say why the change was needed, not what the diff already shows.
- Run `npm run typecheck && npm run lint && npm run test:unit` before pushing.

## License

Copyright (c) 2026 Pagadala Tharun Tej. All rights reserved.

The source is public for viewing and educational reference only. Copying, modifying, distributing or commercial use needs written permission from the copyright holder. See [LICENSE](LICENSE).
