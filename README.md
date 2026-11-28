# Sweety

Your daily glucose log. A full-stack app for recording up to four blood glucose readings a day and
viewing daily and monthly reports.

- Record one reading per slot per day: **Before breakfast, After breakfast, After lunch, After dinner**
  (40–600 mg/dl, no future dates).
- Edit readings in place, delete with undo.
- Reports for any date: **that day**, **the month so far**, and **the previous month** (count, min, max, average).
- Each user sees only their own data.
- **Doctor role:** a patient can choose one doctor, who can then view (not change) that patient's
  readings, reports and chart data.
- Chart data for any month, and pagination for long reading lists.

**Stack:** React 19 + Vite, Express 5 (Node.js), PostgreSQL 17 (Docker), raw SQL with `pg`,
JWT in an httpOnly cookie, Jest + Supertest.

## Prerequisites

- [Node.js](https://nodejs.org/) 20 or newer
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (for PostgreSQL)
- Git

The app uses ports **5440** (PostgreSQL), **4100** (API) and **5180** (web app).

## Getting started

```bash
git clone https://github.com/goutham-hegde/sweety.git
cd sweety

# 1. Start PostgreSQL (creates the "sweety" and "sweety_test" databases)
docker compose up -d

# 2. API
cd server
cp .env.example .env        # Windows cmd: copy .env.example .env
#   then set JWT_SECRET in .env to a long random string:
#   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
npm install
npm run migrate
npm run seed                # optional: adds the demo users below
npm run dev                 # http://localhost:4100

# 3. Web app (in a second terminal)
cd client
npm install
npm run dev                 # http://localhost:5180
```

Open **http://localhost:5180**.

### Demo login

After `npm run seed`:

| Role    | Name       | Email                   | Password    |
| ------- | ---------- | ----------------------- | ----------- |
| Patient | Sweety     | `sweety@example.com`    | `sweety123` |
| Doctor  | Dr. Sweety | `dr.sweety@example.com` | `sweety123` |
| Doctor  | Dr. Rao    | `dr.rao@example.com`    | `sweety123` |

The demo patient has readings for last month and this month up to today, including days with fewer
than four readings and a few days with none, and has chosen Dr. Sweety as their doctor. Doctors can
only be created by the seed script (registering always creates a patient). Running `npm run seed`
again resets the demo users.

## Tests

```bash
cd server
npm test        # Jest + Supertest against the sweety_test database
npm run lint
```

The test run applies migrations to `sweety_test` itself, and every test starts with empty tables.
PostgreSQL must be running (`docker compose up -d`).

## Environment variables

All live in `server/.env` (see `server/.env.example`).

| Variable            | Default                 | Purpose                                                          |
| ------------------- | ----------------------- | ---------------------------------------------------------------- |
| `NODE_ENV`          | `development`           | `production` makes the auth cookie `Secure` (HTTPS only).        |
| `PORT`              | `4100`                  | API port.                                                        |
| `CLIENT_URL`        | `http://localhost:5180` | Origin allowed by CORS.                                          |
| `DATABASE_URL`      | (required)              | PostgreSQL connection for the app.                               |
| `TEST_DATABASE_URL` | (required)              | PostgreSQL connection used by `npm test`.                        |
| `JWT_SECRET`        | (required)              | Secret used to sign login tokens.                                |
| `JWT_EXPIRES_IN`    | `1d`                    | How long a login lasts.                                          |
| `APP_TIMEZONE`      | `Asia/Kolkata`          | IANA timezone that decides what "today" is (no future readings). |

## API

All endpoints are under `/api`. Errors always have the shape
`{ "error": { "message": "...", "field": "..." } }`, where `field` is present when the error belongs
to one input.

| Method | Path             | Description                                                   |
| ------ | ---------------- | ------------------------------------------------------------- |
| `POST` | `/auth/register` | `{ name, email, password }` → 201 `{ user }`, sets the cookie |
| `POST` | `/auth/login`    | `{ email, password }` → `{ user }`, sets the cookie           |
| `POST` | `/auth/logout`   | Clears the cookie → 204                                       |
| `GET`  | `/auth/me`       | The logged-in user → `{ user }`, or 401                       |
| `GET`  | `/health`        | `{ ok: true }`                                                |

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

| Status | When                                                                                |
| ------ | ----------------------------------------------------------------------------------- |
| 400    | Invalid input (missing or out-of-range value, future or invalid date, unknown slot) |
| 401    | Not logged in, or wrong email/password                                              |
| 403    | Wrong role: a doctor on a patient route, or a patient on a doctor route             |
| 404    | The reading or patient doesn't exist **or belongs to someone else**                 |
| 409    | Email already registered; slot already used that day; 4 readings already that day   |
| 429    | Too many login/register attempts (20 per 15 minutes per IP)                         |

## Project structure

```
docker-compose.yml          PostgreSQL 17 on port 5440
docker/postgres-init/       creates the sweety_test database
server/
  src/
    app.js                  Express app: middleware and routes
    config.js               environment variables
    constants.js            slots, limits
    db/                     pg pool, migration runner, migrations/*.sql
    middleware/             requireAuth, requireRole, error handler
    routes/                 auth, readings, reports, myDoctor (patients), doctor (doctors)
    services/               SQL for readings, reports and doctors
    validation/             input checks (pure functions)
    utils/                  dates, token, auth cookie, HttpError
  scripts/seed.js           demo data
  tests/                    Jest + Supertest
client/
  src/
    api/client.js           fetch wrapper (cookie, error handling)
    auth/                   AuthContext, protected routes
    pages/                  Login, Register, Readings, Reports
    components/             form, list rows, slot picker, toast, ...
    validation.js           the server's rules, for instant feedback
```

## Notes

### Assumptions

- **What "today" means.** Dates have no time of day, so "Date cannot be in the future" needs one agreed
  timezone. The server works out today's date in `APP_TIMEZONE` (India time by default), and the web
  app uses the same zone. A reading for today is allowed; tomorrow is not.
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
- In the web app, slots already used that day stay clickable (greyed out, marked "added"), so the
  slot and 4-per-day messages can actually be seen; the date picker blocks future days.

### What I'd improve with more time

- **Frontend tests**: component tests and a few end-to-end tests (e.g. Playwright). Only the API has
  automated tests now.
- **A timezone per user** instead of one for the whole app.
- **Revocable sessions.** A JWT stays valid until it expires, even after logging out elsewhere; a session
  table or refresh tokens would allow "log out everywhere".
- **A CSRF token** on top of `SameSite=Lax` cookies.
- **Share the slot list and validation rules** between server and client instead of keeping two copies.
- **Doctor accounts with verification** (an admin approving doctors) instead of seed-only doctors.
- **CSV export** of readings.
- **Deployment** (hosted database, API and web app).
