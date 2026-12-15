# AI Chat PDF

Upload a PDF and ask questions about it. Answers stream in and cite the pages they come from. Scanned PDFs work too, because every document goes through OCR.

The app also has free PDF tools. Merge, split, rotate, remove pages, watermark and images to PDF run entirely in the browser. Compress runs on the server and requires sign-in.

## Stack

| Part | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19, Tailwind CSS 4 |
| Database | Neon Postgres with Drizzle ORM and pgvector |
| Auth | Better Auth: magic link (Resend) and Google |
| Storage | Cloudflare R2, private bucket, presigned URLs |
| Parsing and OCR | LlamaParse |
| LLM and embeddings | Sumopod (OpenAI-compatible) through the Vercel AI SDK |
| PDF tools | pdf-lib in the browser; iLovePDF for compress |
| Hosting | Vercel |

## How it works

**Uploading a document**

1. The browser asks `POST /api/chat` for a presigned URL and uploads the PDF straight to R2. Files never pass through a Vercel request body, which is capped at 4.5 MB.
2. `POST /api/chat/[id]/complete` checks the size and the `%PDF-` header of what landed in R2, then starts a LlamaParse job.
3. The chat page polls `GET /api/chat/[id]/status`. When parsing is done, the text is split into chunks, embedded (1536 dimensions) and stored in the `document_chunks` table.

**Asking a question**

1. The question is embedded. pgvector finds the closest chunks of that document (up to 8).
2. The chunks, the last few messages and the question go to the chat model, which answers with page citations such as "(p. 4)".
3. The answer streams to the browser and is saved even if the browser disconnects.

Every query is filtered by the signed-in user, so one user can never read another user's documents.

## Limits

| Limit | Value | Where |
|---|---|---|
| Documents per user | 3 | `src/lib/upload-limits.ts` |
| PDF size for chat | 10 MB | `src/lib/upload-limits.ts` |
| Pages parsed per document | 50 | `src/lib/llamaparse.ts` |
| Questions per user per 24 hours | 50 | `src/lib/usage-limits.ts` |
| Compress runs per user per 24 hours | 10 | `src/lib/upload-limits.ts` |

## Local setup

### Requirements

- Node.js 20.9 or newer
- Accounts for [Neon](https://neon.tech), [Cloudflare R2](https://developers.cloudflare.com/r2/), [Google Cloud](https://console.cloud.google.com) (OAuth client), [Sumopod](https://sumopod.com) and [LlamaCloud](https://cloud.llamaindex.ai)
- Optional: [Resend](https://resend.com) for email (required in production) and [iLovePDF](https://developer.ilovepdf.com) for compress

### Steps

1. Install dependencies and create your env file:

   ```bash
   npm install
   cp .env.example .env
   ```

2. Fill in `.env`. Each variable is explained in [.env.example](.env.example). When `npm run dev` or `npm run build` starts, [src/env.ts](src/env.ts) checks the file and lists anything missing or malformed.

   | Variable | Where to get it |
   |---|---|
   | `DATABASE_URL` | Neon console, pooled connection string |
   | `BETTER_AUTH_SECRET` | `openssl rand -base64 32` |
   | `BETTER_AUTH_URL` | `http://localhost:3000` |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google Cloud, OAuth client of type "Web application" |
   | `R2_*` | Cloudflare R2, API token with Object Read & Write on the bucket |
   | `SUMOPOD_API_KEY` | Sumopod dashboard |
   | `LLAMA_CLOUD_API_KEY` | LlamaCloud dashboard |
   | `RESEND_API_KEY`, `EMAIL_FROM` | Resend, after verifying your domain |
   | `ILOVEPDF_PUBLIC_KEY` | iLovePDF developer project |

   Without `RESEND_API_KEY`, development prints the magic link in the terminal instead of sending it.

3. Create the tables. The first migration enables the pgvector extension.

   ```bash
   npm run db:migrate
   ```

4. Configure the external services:

   - **Google OAuth client.** Add `http://localhost:3000` to the authorized JavaScript origins and `http://localhost:3000/api/auth/callback/google` to the authorized redirect URIs. While the app is in Testing mode, add your Google account as a test user.
   - **R2 bucket CORS:**

     ```json
     [
       {
         "AllowedOrigins": ["http://localhost:3000"],
         "AllowedMethods": ["PUT", "GET"],
         "AllowedHeaders": ["Content-Type"],
         "MaxAgeSeconds": 3600
       }
     ]
     ```

   - **R2 lifecycle rule.** Delete objects with the prefix `tmp/` after 1 day. Compress stores its short-lived files there. Chat documents live under `documents/` and are deleted together with their chat.

5. Start the app and open <http://localhost:3000>:

   ```bash
   npm run dev
   ```

## Deploying to Vercel

1. Import the repository in Vercel.
2. Add every variable from `.env` to the project. For production:
   - set `BETTER_AUTH_URL` to the production URL, for example `https://example.com`;
   - generate a new `BETTER_AUTH_SECRET` instead of reusing the local one;
   - set `RESEND_API_KEY`, which the build requires in production.
3. Run the migrations against the production database: `DATABASE_URL=<production url> npm run db:migrate`.
4. In the Google OAuth client, add the production origin and `https://<your-domain>/api/auth/callback/google`.
5. Add the production origin to the R2 CORS `AllowedOrigins`.
6. Deploy, then test sign-in, upload, chat and every tool.

The status and compress routes set `maxDuration` to 300 seconds, and the chat route to 60 seconds. Check that your Vercel plan allows these durations.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Production build (validates env first) |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npm run db:generate` | Generate a migration after changing `src/db/schema` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Browse the database in Drizzle Studio |

## Project structure

```
src/
  app/
    api/chat/           upload, status, messages and delete routes
    api/tools/compress/ compress through R2 and iLovePDF
    dashboard/          signed-in chat pages
    tools/              PDF tool pages
  db/schema/            Drizzle tables (auth, chats, chunks, tool runs)
  lib/
    rag/                chunking, embedding, retrieval and the system prompt
    pdf-tools/          browser-side PDF tools built on pdf-lib
    ingest.ts           LlamaParse job handling and indexing
    r2.ts               R2 client and presigned URLs
  env.ts                environment validation
drizzle/                SQL migrations
```
