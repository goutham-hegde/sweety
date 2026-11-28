CREATE TABLE users (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE CHECK (email = lower(email)),
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL DEFAULT 'patient'
                  CHECK (role IN ('patient', 'doctor')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE readings (
    id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reading_date DATE NOT NULL,
    slot         TEXT NOT NULL CHECK (slot IN ('morning_fasting', 'after_breakfast', 'after_lunch', 'after_dinner')),
    value        INTEGER NOT NULL CHECK (value >= 40 AND value <= 600),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- No separate (user_id, reading_date) index: this UNIQUE index already starts with those columns.
    UNIQUE (user_id, reading_date, slot)
);