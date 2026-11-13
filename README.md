# Courses: online learning platform

An npm-workspaces monorepo for the design in `Online_Learning_Platform_Architecture.pdf`.

| Path | What |
| --- | --- |
| `apps/api` | NestJS modular monolith (HTTP API) + a separate BullMQ worker process |
| `apps/api/prisma` | Postgres schema, migrations, seed data |
| `apps/web` | Next.js (App Router) frontend |
| `docker-compose.yml` | Local Postgres 16 and Redis 7 |

## Run it locally

You need Node 20+ and Docker.

```bash
npm install
cp apps/web/.env.example apps/web/.env.local
docker compose up -d
npm run db:migrate          # creates tables (first run asks for a migration name, e.g. "init")
npm run db:seed             # demo users, categories, two courses, coupon LAUNCH20
```

`apps/api/.env` is already a copy of `apps/api/.env.example`. The Postgres container listens on host port **55432** (not 5432) so it doesn't clash with a locally installed Postgres; Redis is on 6379. Then start each process in its own terminal:

```bash
npm run dev:api      # http://localhost:4000
npm run dev:worker   # background jobs
npm run dev:web      # http://localhost:3000
```

The seed prints the dev accounts (admin, instructor, learner). They all use the password defined in `apps/api/prisma/seed.ts`.

### What works without any third-party keys

- Sign-up/login, browsing, search, free enrollment, articles, quizzes, progress, reviews, admin approval.
- Certificates are issued when every lesson is complete (the PDF is only rendered and uploaded when S3 is configured).
- Emails are logged to the worker console when `RESEND_API_KEY` is empty.

### What needs keys (`apps/api/.env`)

| Feature | Variables |
| --- | --- |
| Paid checkout | `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` (test mode). Point a Razorpay webhook (`payment.captured`, `payment.failed`) at `/webhooks/razorpay`; locally use a tunnel such as `cloudflared` or `ngrok`. |
| Video uploads | `S3_*`. Without Mux, uploaded files play directly from S3 (no transcoding). |
| HLS transcoding | `MUX_TOKEN_ID/SECRET`, `MUX_WEBHOOK_SECRET`, `MUX_SIGNING_KEY_ID`, `MUX_SIGNING_PRIVATE_KEY_BASE64`. Point the Mux webhook at `/webhooks/video`. |
| Email | `RESEND_API_KEY`, `EMAIL_FROM` |

## How it maps to the design

| Design module | Code |
| --- | --- |
| Auth and Users | `modules/auth`: JWT access token (15 min, kept in memory on the client) + rotating refresh token in an httpOnly cookie, hashed in the `RefreshToken` table. Reusing a revoked token revokes every session. |
| Catalog | `modules/catalog`: courses, sections, lessons, categories, instructor CRUD |
| Enrollment and Access | `modules/enrollment`: `hasAccess()` is cached in Redis because the player calls it on every heartbeat |
| Payments and Orders | `modules/payments`: Razorpay order, signed webhook, idempotent fulfilment in one DB transaction, reconcile job for missed webhooks, instructor earnings ledger |
| Progress and Certificates | `modules/progress`, `modules/certificates`, `workers/processors.ts` |
| Reviews | `modules/reviews`: one review per learner per course; rating aggregate updated in the same transaction |
| Notifications | `modules/notifications` (in-app rows) + `email` queue |
| Admin and Analytics | `modules/admin`: review queue, approve/reject, basic stats |

### Changes from the original document

- Money is stored as integer paise with a `currency` column.
- Unique constraints on `reviews(user, course)`, `lesson_progress(user, lesson)`, `certificates(user, course)`, `payments.provider_payment_id` (makes duplicate webhooks a no-op).
- Quizzes are split into `Quiz`, `Question`, `QuizAttempt`.
- `InstructorEarning` and `Payout` tables record revenue share.
- Lesson completion is written straight to Postgres; only playback positions are buffered in Redis (Redis also runs with AOF on).
- Certificate verification is `GET /certificates/:code` on the API and `/verify/:code` on the web.
- Added endpoints: `POST /courses/:id/enroll` (free), `GET /orders/:id`, `POST /uploads/complete`, `POST /webhooks/video`, `POST /quizzes/:id/attempts`, `GET /me`, `GET /me/certificates`, `GET /me/notifications`, `/admin/*`.

## API

```
POST /auth/register | /auth/login | /auth/refresh | /auth/logout      GET /me
GET  /categories
GET  /courses?query=&category=&level=&page=&pageSize=                GET /courses/:slug
POST /courses  PATCH /courses/:id  POST /courses/:id/submit           (instructor)
POST /courses/:id/sections  POST /sections/:id/lessons                (instructor)
GET  /instructor/courses                                              (instructor)
POST /uploads/presign  POST /uploads/complete                          (instructor)
POST /courses/:id/enroll                                              (free courses)
POST /orders  GET /orders/:id  POST /webhooks/razorpay
GET  /me/enrollments
GET  /lessons/:id/playback  PUT /lessons/:id/progress  POST /quizzes/:id/attempts
GET  /courses/:id/reviews  POST /courses/:id/reviews
GET  /certificates/:code  GET /me/certificates
GET  /me/notifications  POST /me/notifications/:id/read
GET  /admin/courses?status=  POST /admin/courses/:id/approve|reject  GET /admin/stats
POST /webhooks/video
GET  /health
```

## Next steps

- **Search:** move from `ILIKE` to Postgres full-text search with a custom migration:
  ```sql
  ALTER TABLE "Course" ADD COLUMN search tsvector
    GENERATED ALWAYS AS (to_tsvector('simple', title || ' ' || description)) STORED;
  CREATE INDEX course_search_idx ON "Course" USING GIN (search);
  ```
  and query it with `websearch_to_tsquery` in `CatalogService.list`.
- Instructor screens for sections, lessons and video upload; email verification and password reset; refunds.
- Use a Redis store for `@nestjs/throttler` once you run more than one API instance.
- Add Sentry and structured logging (pino) before launch.
