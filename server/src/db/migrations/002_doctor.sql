-- Doctor role: each patient can pick one doctor at a time.
-- Doctors are users with role 'doctor' (created by the seed script only).
-- If a doctor is deleted, their patients are simply left without a doctor.
ALTER TABLE users
    ADD COLUMN doctor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    ADD CONSTRAINT users_doctor_not_self CHECK (doctor_id <> id);

-- For "list my patients".
CREATE INDEX users_doctor_id_idx ON users (doctor_id);
