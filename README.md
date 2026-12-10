# Vladimir Leonov — portfolio

[![Docker Image](https://img.shields.io/docker/v/vlleo/vladimir_dev?sort=semver)](https://hub.docker.com/r/vlleo/vladimir_dev)

Personal portfolio site (Next.js): EN/RU, SEO/PWA basics, contact dialog, CV download.

**Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS 4
**Requirements:** Node.js 24, npm 11+

## Architecture

- `app/` and `src/` contain the localized Next.js portfolio, AI chat, and BFF. Frontend code follows the `shared`, `entities`, `features`, and `widgets` layers.
- `apps/api/` is a separate NestJS application with its own dependencies. It provides JWT authentication, document management, indexing, and question answering.
- PostgreSQL stores documents and users. Published documents are split into chunks, embedded with Gemini, and indexed in Qdrant. Search combines Qdrant semantic retrieval with PostgreSQL lexical retrieval and reranks the results before Gemini generates an answer with sources.
- The browser calls the Next.js BFF at `/api/ask`; the BFF validates and rate-limits requests before forwarding them to the API. Conversation history, the answer cache, and rate-limit counters are held in process memory and reset on restart.
- Document changes require reindexing before the updated content can be used by the assistant. The API exposes authenticated document and indexing endpoints and development Swagger documentation at `/doc`.

## Local development

```bash
cp .env.example .env
# for local UI you can set NEXT_PUBLIC_SITE_URL=http://localhost:3000

npm ci
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| Script           | Description            |
| ---------------- | ---------------------- |
| `npm run dev`    | Dev server (Turbopack) |
| `npm run build`  | Production build       |
| `npm start`      | Serve production build |
| `npm run lint`   | ESLint                 |
| `npm run format` | Prettier               |

## Environment (Client)

Copy `.env.example` → `.env` / GitHub Secrets

| Variable                    | Purpose                                                                                                                                                                                                                                                |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_SITE_URL`      | Canonical origin (no trailing slash), e.g. `https://your_domain.com`.                                                                                                                                                                                  |
| `NEXT_PUBLIC_SITE_INDEXING` | Optional override: `false` disables indexing; `true` enables it. When omitted, a production build with a configured domain is indexable; localhost, IP addresses, invalid URLs, and non-production builds are not. In CD set via `PROD_SITE_INDEXING`. |
| `WEB_IMAGE`                 | Compose image tag. Local:`vladimir_dev:local`. VPS/CD: Hub tag, e.g. `vlleo/vladimir_dev:v1.1.0`.                                                                                                                                                      |
| `NGINX_HTTPS_PORT`          | Optional. Host → nginx`443`, default `443`. On CD also GitHub Variable (see below).                                                                                                                                                                    |

`NEXT_PUBLIC_*` are inlined at **build time**. Changing the site URL requires a rebuild (and a new release image in production).

For `your_domain.com`, set `NEXT_PUBLIC_SITE_URL=https://your_domain.com` when building locally or set the GitHub Actions secret `PROD_SITE_URL` to that value for release builds. Leave `PROD_SITE_INDEXING` unset for automatic production indexing, or set it to `false` to disable indexing. An explicit `true` overrides the environment and host safeguards, so do not use it for staging or local builds.

### GitHub Actions (release / CI)

Configure in **Settings → Secrets and variables → Actions**:

| Name                                     | Type                | Used for                                                                      |
| ---------------------------------------- | ------------------- | ----------------------------------------------------------------------------- |
| `CI_RUNNER_IMAGE`                        | Variable            | `runs-on` in CI/CD                                                            |
| `NGINX_HTTPS_PORT`                       | Variable (optional) | Host HTTPS port written to VPS `.env` on deploy; default `443`                |
| `PROD_SITE_INDEXING`                     | Variable            | Build-arg `NEXT_PUBLIC_SITE_INDEXING` (`true` → search indexing allowed)      |
| `DOCKERHUB_REPO`                         | Variable (optional) | Docker Hub image; default `vlleo/vladimir_dev` (Hub namespace ≠ GitHub owner) |
| `DOCKERHUB_USERNAME` / `DOCKERHUB_TOKEN` | Secrets             | Docker Hub login; username must match Hub namespace (`vlleo`)                 |
| `GHCR_REPO`                              | Variable (optional) | GHCR image; default `ghcr.io/<github.repository>`                             |
| `PROD_SITE_URL`                          | Secret              | Build-arg `NEXT_PUBLIC_SITE_URL`                                              |
| `VPS_HOST` / `VPS_USER` / `VPS_SSH_KEY`  | Secrets             | SSH deploy                                                                    |

Hub image defaults to `vlleo/vladimir_dev`; GHCR follows `ghcr.io/<github.repository>`. Tag comes from `github.ref_name` (e.g. `v1.0.0`).

## Environment (NestJS API)

The API in `apps/api` uses the variables below. Set credentials and API keys in the API environment; do not commit their values. Defaults shown here come from the API code, not from an environment file.

| Variable                                  | Purpose and default                                                                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEST_PORT`                               | API listening port. Default: `3001`.                                                                                                        |
| `NODE_ENV`                                | Runtime environment. In `production`, development-only Swagger setup is disabled.                                                           |
| `DATABASE_URL`                            | PostgreSQL connection URL used by Prisma. Required for database access.                                                                     |
| `JWT_SECRET_KEY`                          | Secret used to sign access tokens.                                                                                                          |
| `JWT_SECRET_REFRESH_KEY`                  | Secret used to sign and verify refresh tokens.                                                                                              |
| `TOKEN_EXPIRE_TIME`                       | Access token lifetime. Default: `15m`.                                                                                                      |
| `TOKEN_REFRESH_EXPIRE_TIME`               | Refresh token lifetime. Default: `7d`.                                                                                                      |
| `AUTH_THROTTLE_TTL_MS`                    | Login rate-limit window in milliseconds. Default: `60000`.                                                                                  |
| `AUTH_THROTTLE_LIMIT`                     | Maximum login requests per window. Default: `10`.                                                                                           |
| `SEED_ADMIN_LOGIN`, `SEED_ADMIN_PASSWORD` | Administrator credentials used by the database seed.                                                                                        |
| `CRYPT_SALT`                              | bcrypt rounds used by the administrator seed.                                                                                               |
| `GEMINI_API_KEY`                          | Gemini API key, required for embeddings and answer generation.                                                                              |
| `GEMINI_API_BASE_URL`                     | Gemini API origin. Default: `https://generativelanguage.googleapis.com`.                                                                    |
| `GEMINI_MODEL`                            | Model used to generate answers. Default: `gemini-3.1-flash-lite`.                                                                           |
| `GEMINI_EMBEDDING_MODEL`                  | Embedding model. Default and currently supported model: `gemini-embedding-2`.                                                               |
| `AI_RATE_LIMIT_RPM`                       | Maximum Gemini HTTP calls per rolling minute per API process, including indexing and retries. Default: `20`.                                |
| `AI_CACHE_TTL_SEC`                        | In-memory answer cache lifetime in seconds. Default: `300`.                                                                                 |
| `ASK_TIMEOUT_MS`                          | Overall Ask operation timeout in milliseconds. Default: `40000`.                                                                            |
| `RAG_INDEX_TIMEOUT_MS`                    | Overall indexing operation timeout in milliseconds. Default: `120000`.                                                                      |
| `RAG_VECTOR_DB_URL`                       | Qdrant URL reachable from the API. Default: `http://127.0.0.1:6333`; use the service hostname when the API runs in the same Docker network. |
| `RAG_VECTOR_COLLECTION`                   | Qdrant collection name. Default: `portfolio_documents`.                                                                                     |
| `RAG_EMBEDDING_VECTOR_SIZE`               | Embedding vector dimensions. Default: `3072`. Must match the collection configuration.                                                      |
| `RAG_CHUNK_SIZE`                          | Document chunk size in Unicode code points. Default: `800`.                                                                                 |
| `RAG_CHUNK_OVERLAP`                       | Overlap between chunks in Unicode code points. Default: `200`; must be smaller than the chunk size.                                         |
| `RAG_CHAT_RETRIEVAL_LIMIT`                | Maximum number of retrieved chunks passed to answer generation. Default: `5`.                                                               |
| `RAG_SEMANTIC_SCORE_THRESHOLD`            | Minimum semantic similarity score. Default: `0.35`.                                                                                         |
| `RAG_SQL_TIMEOUT_MS`                      | Timeout for retrieval database operations in milliseconds. Default: `5000`.                                                                 |
| `RAG_CONVERSATION_MAX_MESSAGES`           | Maximum messages retained per conversation; must be even. Default: `20` messages, or 10 question-answer pairs.                              |
| `RAG_CONVERSATION_MAX_CONVERSATIONS`      | Maximum in-memory conversations per API process. Default: `1000`.                                                                           |
| `RAG_CONVERSATION_TTL_SEC`                | Conversation idle lifetime in seconds. Default: `1800`.                                                                                     |
| `RAG_PROMPT_CONTEXT_TOKENS`               | Context token budget used to construct the prompt. Default: `8192`.                                                                         |
| `RAG_ANSWER_MAX_OUTPUT_TOKENS`            | Maximum output tokens requested from Gemini. Default: `600`.                                                                                |

The Next.js BFF also needs `API_INTERNAL_URL` pointing to the API origin. When Next.js and NestJS run in separate containers, `127.0.0.1` refers to each container itself; use a reachable API service hostname and port.

## Docker

Images: **Docker Hub** (primary) + **GHCR** (mirror).

```bash
docker pull vlleo/vladimir_dev:latest
```

Compose defines `web`, the NestJS API, PostgreSQL, Qdrant, nginx, and an optional certbot service. The API is reachable by the frontend on the internal network; PostgreSQL and Qdrant host ports bind to loopback.

## Database (PostgreSQL + Prisma)

The API uses **PostgreSQL** via **Prisma ORM**. The connection string is read from **`DATABASE_URL`**. For an API running on the host, use `localhost:5433` by default: Compose maps `${POSTGRES_PORT:-5433}` on the host to port `5432` in the `postgres` container. If `POSTGRES_PORT` is set, use its value instead. An API container on the same Docker network can connect to `postgres:5432`.

### npm scripts (`package.json`)

| Script        | Command           | Purpose                                                                                                                                       |
| ------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **`db:seed`** | `npm run db:seed` | Runs`npx prisma db seed` — fills the database with initial data from `prisma/seed.ts` (requires applied migrations and valid `DATABASE_URL`). |

### Prisma CLI (run with `npx`)

Run **`npx prisma …`** from `apps/api` (with the API environment configured — Prisma reads `DATABASE_URL` via `prisma.config.ts`). The API also provides npm scripts for client generation and migrations.

| Command                     | When to use                                                                              |
| --------------------------- | ---------------------------------------------------------------------------------------- |
| `npx prisma generate`       | After changing`prisma/schema.prisma` — regenerates the Prisma client (`@prisma/client`). |
| `npx prisma migrate dev`    | **Development:** create and apply a new migration from schema changes.                   |
| `npx prisma migrate deploy` | **CI/production:** apply existing migrations from `prisma/migrations/`.                  |
| `npx prisma migrate reset`  | **Dev only:** drops the database, reapplies all migrations, runs seed (destructive).     |
| `npx prisma db seed`        | Same as**`npm run db:seed`** — seed data.                                                |
| `npx prisma studio`         | Open a browser UI to browse/edit tables.                                                 |

Typical local workflow: configure **`DATABASE_URL`** → apply migrations from `apps/api` → optionally run the seed → start the API.

## Running the full application

### Local development

1. Configure PostgreSQL credentials for Compose and the API variables listed above. For NestJS running on the host, use `RAG_VECTOR_DB_URL=http://127.0.0.1:6333` and a `DATABASE_URL` pointing to `127.0.0.1:5433` (or the configured `POSTGRES_PORT`). Set the frontend's `API_INTERNAL_URL` to the host API origin, for example `http://127.0.0.1:3001` when using the default `NEST_PORT`.
2. From the repository root, start the databases:

   ```bash
   docker compose up -d postgres qdrant
   ```

3. From `apps/api`, install dependencies, generate the Prisma client, apply the existing migrations, and start NestJS:

   ```bash
   npm ci
   npm run db:generate
   npm run db:migrate:deploy
   npm run start:dev
   ```

   For a new development database, configure the administrator seed credentials and run `npm run db:seed` from `apps/api`. Create and index published documents through the API before using the assistant. Qdrant's dashboard is available at `http://localhost:6333/dashboard` with the default port.

4. From the repository root, install frontend dependencies and run `npm run dev`. Open `http://localhost:3000`; development Swagger is at `http://localhost:3001/doc` when using the default API port.

### Docker deployment

The release Compose configuration runs the frontend, NestJS API, PostgreSQL, and Qdrant on `developer_net`. Configure the following service settings:

- Build the `api` service from `apps/api/Dockerfile` with build context `apps/api`. Configure the required API variables and wait for healthy PostgreSQL and Qdrant services.
- In the API container, use `RAG_VECTOR_DB_URL=http://qdrant:6333` and a `DATABASE_URL` pointing to `postgres:5432`. Set `NEST_PORT` consistently with the API listener.
- Pass `API_INTERNAL_URL=http://api:3001` to the `web` container at runtime when the API uses its default port. Use the actual API service name and port if they differ; `127.0.0.1` inside `web` points to `web` itself.
- Supply PostgreSQL, JWT, Gemini, and administrator seed settings through the deployment environment. The API image's entrypoint applies Prisma migrations and runs the administrator seed on startup.

With the release Compose configuration and environment variables in place, build and start the stack from the repository root:

```bash
docker compose up -d --build
```

The API reads its runtime settings from `api.runtime.env` in the Compose directory (or the file named by `API_ENV_FILE`). The Compose environment must also define `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB`. The API's `DATABASE_URL` must use `postgres:5432` and match those credentials. Keep the runtime files outside version control.

For GitHub Actions deployment, provision the persistent Compose environment file and `api.runtime.env` on the VPS before releasing. The release workflow preserves these files and deploys frontend and API images with the same tag. API startup applies migrations and runs the administrator seed.

## Deploy on VPS

- Stack: Next.js (`web`, internal `:3000`) behind **nginx** (host `:80` and `NGINX_HTTPS_PORT` → container `443`).
- TLS: **Let's Encrypt** for `your_domain.com` and `www.your_domain.com` (certbot, HTTP-01 webroot); `www` redirects to `https://your_domain.com`.
- Renew: daily cron on the VPS runs `docker compose --profile certbot run --rm -T certbot renew --quiet` and then reloads nginx.
- CD: push annotated tag `v*` on `main` → build & push Hub+GHCR → SSH deploy (`docker compose pull && up -d`).
