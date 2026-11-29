const express = require('express');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcrypt');
const pool = require('../db/pool');
const config = require('../config');
const HttpError = require('../utils/httpError');
const requireAuth = require('../middleware/requireAuth');
const { signToken } = require('../utils/token');
const { setAuthCookie, clearAuthCookie } = require('../utils/authCookie');
const { validateRegister, validateLogin, wrongSideMessage } = require('../validation/auth');

const router = express.Router();

const BCRYPT_ROUNDS = 12;
const UNIQUE_VIOLATION = '23505';
const LOGIN_FAILED = 'Incorrect email or password.';

// Compared against when the email is unknown, so a wrong email takes as long as a wrong
// password and response times don't reveal which emails are registered.
const dummyHash = bcrypt.hash('not-a-real-password', BCRYPT_ROUNDS);

// Slows down password guessing: 20 register/login attempts per IP per 15 minutes.
// Off in tests, because every test request comes from the same IP.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => config.isTest,
  message: { error: { message: 'Too many attempts. Please try again in a few minutes.' } },
});

router.post('/register', authLimiter, async (req, res) => {
  const { name, email, password } = validateRegister(req.body);
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  let user;
  try {
    const { rows } = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, role`,
      [name, email, passwordHash],
    );
    user = rows[0];
  } catch (err) {
    // Rely on the UNIQUE constraint rather than a SELECT first: that is race-free.
    if (err.code === UNIQUE_VIOLATION) {
      throw new HttpError(409, 'Email already registered.', 'email');
    }
    throw err;
  }

  setAuthCookie(res, signToken(user));
  res.status(201).json({ user });
});

router.post('/login', authLimiter, async (req, res) => {
  const { email, password, role } = validateLogin(req.body);

  const { rows } = await pool.query(
    'SELECT id, name, email, role, password_hash FROM users WHERE email = $1',
    [email],
  );
  const found = rows[0];

  const ok = await bcrypt.compare(password, found ? found.password_hash : await dummyHash);
  if (!found || !ok) throw new HttpError(401, LOGIN_FAILED);
  // Logged in on the other side of the login page. Checked only after the password, so it
  // reveals nothing to someone who doesn't know it. No cookie is set.
  if (role && role !== found.role) throw new HttpError(403, wrongSideMessage(found.role), 'role');

  const user = { id: found.id, name: found.name, email: found.email, role: found.role };
  setAuthCookie(res, signToken(user));
  res.json({ user });
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.status(204).end();
});

router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await pool.query('SELECT id, name, email, role FROM users WHERE id = $1', [
    req.user.id,
  ]);
  // Valid token but the account was deleted since it was issued.
  if (rows.length === 0) throw new HttpError(401, 'Not logged in.');
  res.json({ user: rows[0] });
});

module.exports = router;
