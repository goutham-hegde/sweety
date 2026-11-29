# Sweety

Your daily glucose log. A full-stack app for recording up to four blood glucose readings a day and
viewing daily and monthly reports.

- Record one reading per slot per day: **Morning (fasting), After breakfast, After lunch, After dinner**
  (40–600 mg/dl, no future dates).
- Edit readings in place, delete with undo.
- Reports for any date: **that day**, **the month so far**, and **the previous month** (count, min, max, average).
- Each user sees only their own data.
- **Patient / Doctor switch** on the login page (registering is for patients only).
- **Doctor role:** a patient chooses one doctor on the **My doctor** page. That doctor sees them on
  their **Patients** list and can view (not change) their reports, month graph and readings.
- A month graph on the Reports page: each day's lowest-to-highest range, with the average as a line.
  Click a day to see its readings.
- Pagination for long reading lists.
- Report results cached in **Redis**, cleared whenever a reading changes.
- A daily **BullMQ** job that logs a reminder for every patient with fewer than four readings that day.
- **Docker:** one command starts PostgreSQL, Redis, the app and the worker.

**Stack:** React 19 + Vite, Express 5 (Node.js), PostgreSQL 17 (Docker), raw SQL with `pg`,
JWT in an httpOnly cookie, Redis (ioredis) + BullMQ, Jest + Supertest, Vitest + React Testing Library.

## Demo

[Watch the demo video (1.5 min)](docs/sweety-demo.mp4)

| Readings | Reports |
|---|---|
| ![Readings page](docs/screenshots/04-readings.png) | ![Reports page](docs/screenshots/09-reports.png) |

[All screenshots](docs/screenshots)

## Prerequisites

| You need                                                                   | Option A: Docker only | Option B: local development |
| -------------------------------------------------------------------------- | --------------------- | --------------------------- |
| [Git](https://git-scm.com/)                                                | yes                   | yes                         |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/)          | yes                   | yes (PostgreSQL and Redis)  |
| [Node.js](https://nodejs.org/) **22 or newer** (22.12+)                    | no                    | yes                         |

The app uses ports **5440** (PostgreSQL), **6390** (Redis), **8180** (the app in Docker), and for
local development **4100** (API) and **5180** (web app).

## Getting started

There are two ways to run Sweety. **Option A** is the quickest way to try it; **Option B** runs the API
and web app with Node for development (hot reload, tests, the demo-login button).

### Option A: Docker only

Needs only Git and Docker. From a terminal:

```bash
git clone https://github.com/goutham-hegde/sweety.git
cd sweety
cp server/.env.example server/.env           # Windows cmd: copy server\.env.example server\.env
docker compose --profile app up -d --build   # PostgreSQL, Redis, the app and the reminder worker
docker compose exec app npm run seed         # recommended: the demo users and readings below
```

Open **http://localhost:8180** and log in with a [demo account](#demo-login).

One container serves the API and the built web app, and runs the database migrations when it starts;
a second one runs the reminder worker (`docker compose logs -f worker`). The placeholder `JWT_SECRET`
in `server/.env` is fine for trying the app locally; set a long random string for anything else.
`docker compose --profile app down` stops everything.

### Option B: local development

Needs Git, Docker and Node.js 22+. Use two terminals.

**Terminal 1: database and API**

```bash
git clone https://github.com/goutham-hegde/sweety.git
cd sweety
docker compose up -d          # PostgreSQL and Redis (creates the "sweety" and "sweety_test" databases)
cd server
cp .env.example .env          # Windows cmd: copy .env.example .env
npm install
npm run migrate
npm run seed                  # recommended: the demo users and readings below
npm run dev                   # API on http://localhost:4100; leave this running
```

In `.env`, replace the placeholder `JWT_SECRET` with a long random string, for example the output of
`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` (the placeholder also works locally).

**Terminal 2: web app** (open a new terminal in the `sweety` folder)

```bash
cd client
npm install
npm run dev                   # web app on http://localhost:5180; leave this running
```

Open **http://localhost:5180** and log in with a [demo account](#demo-login).

Optional, in a third terminal from the `sweety` folder: `cd server` then `npm run worker` starts the
daily reminder job (below).

### Daily reminder (BullMQ)

The worker schedules a job for **10:00 pm every day** (`APP_TIMEZONE`). It logs one line for each
patient with fewer than four readings that day, for example:

```
Reminder for Sweety: 2 readings missing on Sun, 29 Nov 2026.
```

In Option B, `npm run worker -- --now` (in `server/`) also runs it once straight away; in Docker the
worker container runs the schedule. The schedule is kept in Redis, so
restarting the worker doesn't add a second one.

### Demo login

After seeding (`npm run seed`, or `docker compose exec app npm run seed` in Docker):

| Role    | Name       | Email                   | Password     |
| ------- | ---------- | ----------------------- | ------------ |
| Patient | Sweety     | `sweety@example.com`    | `sweety*123` |
| Doctor  | Dr. Sweety | `dr.sweety@example.com` | `sweety*123` |
| Doctor  | Dr. Rao    | `dr.rao@example.com`    | `sweety*123` |

The demo patient has readings for last month and this month up to today, including days with fewer
than four readings and a few days with none, and has chosen Dr. Sweety as their doctor. Doctors can
only be created by the seed script (registering always creates a patient). Seeding
again resets the demo users.

In local development (Option B), the login page also shows the demo account for the chosen
side (Patient or Doctor) with a **Use demo account** button that fills in the form. Production builds,
including the Docker app, leave it out.

## Tests

Run after the Option B setup, from the `sweety` folder, with PostgreSQL and Redis running
(`docker compose up -d`):

```bash
cd server
npm test        # Jest + Supertest against the sweety_test database and Redis database 1
npm run lint
cd ../client
npm test        # Vitest + React Testing Library: the reading form, login page and doctor screens
```

The server test run applies migrations to `sweety_test` itself, and every test starts with empty
tables and an empty Redis test database.

## Environment variables

All live in `server/.env` (see `server/.env.example`).

| Variable            | Default                 | Purpose                                                          |
| ------------------- | ----------------------- | ---------------------------------------------------------------- |
| `NODE_ENV`          | `development`           | `development` or `production`.                                   |
| `PORT`              | `4100`                  | API port.                                                        |
| `CLIENT_URL`        | `http://localhost:5180` | Origin allowed by CORS.                                          |
| `DATABASE_URL`      | (required)              | PostgreSQL connection for the app.                               |
| `TEST_DATABASE_URL` | (required)              | PostgreSQL connection used by `npm test`.                        |
| `JWT_SECRET`        | (required)              | Secret used to sign login tokens.                                |
| `JWT_EXPIRES_IN`    | `1d`                    | How long a login lasts.                                          |
| `APP_TIMEZONE`      | `Asia/Kolkata`          | IANA timezone the server uses for "today" (no future readings). The web app's copy is in `client/src/constants.js`; change both. |
| `REDIS_URL`         | (none)                  | Redis for the report cache and the worker. Without it: no cache. |
| `TEST_REDIS_URL`    | (none)                  | Redis used by `npm test` (database 1, emptied before each test). |
| `HTTPS`             | `true` in production    | `true` makes the auth cookie `Secure` and sends HSTS.            |
| `CLIENT_DIST`       | (none)                  | Built web app for the API to serve (set in the Docker image).    |

## API

All endpoints are under `/api`. Errors always have the shape
`{ "error": { "message": "...", "field": "..." } }`, where `field` is present when the error belongs
to one input.

| Method | Path             | Description                                                   |
| ------ | ---------------- | ------------------------------------------------------------- |
| `POST` | `/auth/register` | `{ name, email, password }` → 201 `{ user }`, sets the cookie |
| `POST` | `/auth/login`    | `{ email, password, role? }` → `{ user }`, sets the cookie    |
| `POST` | `/auth/logout`   | Clears the cookie → 204                                       |
| `GET`  | `/auth/me`       | The logged-in user → `{ user }`, or 401                       |
| `GET`  | `/health`        | `{ ok: true }`                                                |

The login page has a **Patient / Doctor** switch and sends it as `role`. A correct password on the
wrong side gets 403 with `field: "role"` ("This is a doctor account. Use the doctor log in.") and no
cookie; a wrong password always gets the same 401. Without `role`, any account can log in.

**Patients**

| Method   | Path                           | Description                                                 |
| -------- | ------------------------------ | ----------------------------------------------------------- |
| `GET`    | `/readings?date=YYYY-MM-DD`    | One day's readings, in slot order → `{ readings }`          |
| `GET`    | `/readings?from=...&to=...`    | A date range (either end optional); no filter returns all   |
| `POST`   | `/readings`                    | `{ date, slot, value }` → 201 `{ reading }`                 |
| `PUT`    | `/readings/:id`                | `{ date, slot, value }` → `{ reading }`                     |
| `DELETE` | `/readings/:id`                | → 204                                                       |
| `GET`    | `/reports?date=YYYY-MM-DD`     | `{ date, daily, monthToDate, previousMonth, readings }`     |
| `GET`    | `/reports/chart?month=YYYY-MM` | `{ month, days: [{ date, count, min, max, avg }] }`         |
| `GET`    | `/doctors`                     | The doctors to choose from → `{ doctors: [{ id, name }] }`  |
| `GET`    | `/my-doctor`                   | `{ doctor: { id, name } }`, or `{ doctor: null }`           |
| `PUT`    | `/my-doctor`                   | `{ doctorId }` → `{ doctor }` (replaces the current doctor) |
| `DELETE` | `/my-doctor`                   | Removes the doctor → 204                                    |

**Doctors** (read-only, only for patients who chose this doctor)

| Method | Path                            | Description                                  |
| ------ | ------------------------------- | -------------------------------------------- |
| `GET`  | `/doctor/patients`              | `{ patients: [{ id, name, email }] }`        |
| `GET`  | `/doctor/patients/:id/readings` | Same options and response as `GET /readings` |
| `GET`  | `/doctor/patients/:id/reports`  | Same as `GET /reports`                       |
| `GET`  | `/doctor/patients/:id/chart`    | Same as `GET /reports/chart`                 |

Everything except `/auth/*` and `/health` needs the login cookie. `slot` is one of `morning_fasting`,
`after_breakfast`, `after_lunch`, `after_dinner`. Each report summary is
`{ from, to, count, min, max, avg }`; for an empty period `count` is 0 and the others are `null`.
The chart lists every day of the month, with the same nulls on days without readings.

**Reading lists** (`GET /readings` and the doctor's `/readings`) also accept:

- `order=asc|desc`: oldest first (default) or newest first.
- `page` and `limit` (1–100, default 20): when either is given, the response also has
  `pagination: { page, limit, total, totalPages }`. Without them, all matching readings are returned.

| Status | When                                                                                                                                     |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | Invalid input (missing or out-of-range value, future or invalid date, unknown slot)                                                      |
| 401    | Not logged in, or wrong email/password                                                                                                   |
| 403    | Wrong role: a doctor on a patient route, or a patient on a doctor route; logging in on the wrong side (`role` doesn't match the account) |
| 404    | The reading or patient doesn't exist **or belongs to someone else**                                                                      |
| 409    | Email already registered; slot already used that day; 4 readings already that day                                                        |
| 429    | Too many login/register attempts (20 per 15 minutes per IP)                                                                              |

## Project structure

```
docker-compose.yml          PostgreSQL 17 (5440), Redis 8 (6390); with --profile app also the app and worker
Dockerfile                  builds the web app, then the server image that serves it
docker/postgres-init/       creates the sweety_test database
server/
  src/
    app.js                  Express app: middleware and routes
    config.js               environment variables
    constants.js            slots, limits
    db/                     pg pool, migration runner, migrations/*.sql
    middleware/             requireAuth, requireRole, error handler
    routes/                 auth, readings, reports, myDoctor (patients), doctor (doctors)
    services/               SQL for readings, reports, doctors and reminders; the Redis cache
    worker.js               BullMQ worker: the daily reminder job
    validation/             input checks (pure functions)
    utils/                  dates, token, auth cookie, HttpError
  scripts/seed.js           demo data
  tests/                    Jest + Supertest
client/
  src/
    api/client.js           fetch wrapper (cookie, error handling)
    auth/                   AuthContext, protected routes
    pages/                  Login, Register, Readings, Reports, MyDoctor (patients), Patients + Patient (doctors)
    components/             form, list rows, slot picker, toast, ...
    validation.js           the server's rules, for instant feedback
    components/*.test.jsx   Vitest + React Testing Library
```

## Notes

### Assumptions

- **Database.** The title says MERN, but the assignment specifies PostgreSQL, so I used PostgreSQL
  instead of MongoDB.
- **What "today" means.** Dates have no time of day, so "Date cannot be in the future" needs one agreed
  timezone. The server uses `APP_TIMEZONE` (default `Asia/Kolkata`). The web app has `Asia/Kolkata`
  set in `client/src/constants.js`; if you change one, change the other. A reading for today is allowed; tomorrow is not.
- **"4 readings per day" and "one per slot".** There are exactly four slots and each can be used once a
  day, so a fifth reading is only possible when every slot is already taken. The API checks the
  day's count first, so that case gets the clearer "You can add only 4 readings per day." message
  instead of the slot message. A `UNIQUE (user_id, reading_date, slot)` constraint in the database is
  the real guarantee, so two requests at the same moment can't both get in.
- **Editing** a reading doesn't count against itself: changing the value of a reading on a full day
  works, but moving it into a slot that's taken does not.
- **Other users' data.** Asking for, editing or deleting a reading that belongs to someone else returns
  **404**, the same as a reading that doesn't exist, so the API never reveals which ids exist.
- **Values** must be whole numbers from 40 to 600 mg/dl (120.5 and "abc" are rejected).
- **Reports.** "Month so far" is the 1st of the chosen date's month up to that date; "last month" is the
  whole calendar month before it. The average is rounded to one decimal place in SQL
  (`ROUND(AVG(value)::numeric, 1)`). A period with no readings returns a count of 0 and `null` for
  min, max and average, so the app can show "No readings in this period." rather than a misleading 0.
- **Dates** are passed around as `YYYY-MM-DD` strings, never JavaScript `Date` objects, so a
  difference between the server's and the browser's timezones can't shift a reading to another day.
- **Colour bands** (Low < 70, In range 70–180, High > 180 mg/dl) are only a visual aid, not medical
  advice.
- **Emails** are case-insensitive: they are stored in lowercase.
- **Doctors.** A patient chooses their own doctor, one at a time, and can remove them; that choice is the
  patient's consent. A doctor can only view, never change, data, and only for patients who chose them.
  Any other patient returns **404**, like a missing one. Doctors can't register themselves: they are
  created by the seed script, since a real app would need to verify them. Doctors don't record readings
  of their own, so the patient routes return **403** for them.
- In the web app, clicking a slot that already has a reading offers **Edit** and **Delete** instead of a
  new value field, so a fifth reading can't be entered there. The "You can add only 4 readings per day."
  rule is still enforced (and tested) by the API. The slot message appears when editing a reading
  into a slot that's already taken. The date picker blocks future days.

### What I'd improve with more time

- **Doctor enrolment.** An "enrol as a doctor" option where a doctor enters their details and medical
  licence.
- **Approval for doctor accounts.** There are only two doctors now (created by the seed script), because
  nobody should be able to create a doctor account by themselves. In future, enrolling as a doctor would
  need approval from the platform.
- **A profile page** where users can manage all their details.
- **Sharing a profile** with someone the user trusts, for safety.
- **Reading alarms.** An alarm for each reading slot once its time window has passed, to remind the user;
  if the user doesn't respond, their emergency contact is informed.
- **A timezone per user** instead of one for the whole app.
- **Revocable sessions.** A JWT stays valid until it expires, even after logging out elsewhere; a session
  table or refresh tokens would allow "log out everywhere".
- **Share the slot list and validation rules** between server and client instead of keeping two copies.
- **CSV export** of readings.
- **Deployment** (hosted database, API and web app).
