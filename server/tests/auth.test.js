const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const pool = require('../src/db/pool');
const config = require('../src/config');

const valid = { name: 'Asha Rao', email: 'asha@example.com', password: 'correct-horse' };

// Registers through an agent, which keeps the auth cookie for later requests.
async function registered(body = valid) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').send(body);
  expect(res.status).toBe(201);
  return agent;
}

function authCookie(res) {
  return (res.headers['set-cookie'] || []).find((c) => c.startsWith('token='));
}

describe('POST /api/auth/register', () => {
  it('creates the user, logs them in, and /me returns them', async () => {
    const agent = request.agent(app);

    const res = await agent.post('/api/auth/register').send(valid);
    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: expect.any(Number),
      name: 'Asha Rao',
      email: 'asha@example.com',
      role: 'patient',
    });

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user).toEqual(res.body.user);
  });

  it('sets an httpOnly, SameSite=Lax cookie', async () => {
    const res = await request(app).post('/api/auth/register').send(valid);
    const cookie = authCookie(res);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
  });

  it('trims the name and stores the email trimmed and lowercased', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, name: '  Asha Rao  ', email: '  Asha@Example.COM ' });
    expect(res.status).toBe(201);
    expect(res.body.user.name).toBe('Asha Rao');
    expect(res.body.user.email).toBe('asha@example.com');
  });

  it('stores a bcrypt hash, never the plain password', async () => {
    await registered();
    const { rows } = await pool.query('SELECT password_hash FROM users');
    expect(rows[0].password_hash).not.toBe(valid.password);
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$12\$/);
  });

  it('never returns the password hash', async () => {
    const res = await request(app).post('/api/auth/register').send(valid);
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
  });

  it('rejects a duplicate email with 409, case-insensitively', async () => {
    await registered();
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, email: 'ASHA@example.com' });
    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({ message: 'Email already registered.', field: 'email' });
  });

  it.each([
    ['name missing', { name: undefined }, 'name', 'Name is required.'],
    ['name only spaces', { name: '   ' }, 'name', 'Name is required.'],
    ['name too long', { name: 'a'.repeat(51) }, 'name', 'Name must be at most 50 characters.'],
    ['name not a string', { name: 42 }, 'name', 'Name is required.'],
    ['email missing', { email: undefined }, 'email', 'Enter a valid email address.'],
    ['email without @', { email: 'asha.example.com' }, 'email', 'Enter a valid email address.'],
    [
      'email without domain dot',
      { email: 'asha@example' },
      'email',
      'Enter a valid email address.',
    ],
    ['email with spaces', { email: 'as ha@example.com' }, 'email', 'Enter a valid email address.'],
    [
      'password missing',
      { password: undefined },
      'password',
      'Password must be at least 8 characters.',
    ],
    [
      'password too short',
      { password: '1234567' },
      'password',
      'Password must be at least 8 characters.',
    ],
    [
      'password over 72 bytes',
      { password: 'a'.repeat(73) },
      'password',
      'Password must be at most 72 characters.',
    ],
  ])('rejects %s with 400', async (_label, override, field, message) => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, ...override });
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ message, field });
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM users');
    expect(rows[0].n).toBe(0);
  });

  it('accepts a name of exactly 50 characters and a password of exactly 8', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, name: 'a'.repeat(50), password: '12345678' });
    expect(res.status).toBe(201);
  });

  it('rejects a request with no body', async () => {
    const res = await request(app).post('/api/auth/register');
    expect(res.status).toBe(400);
    expect(res.body.error.field).toBe('name');
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => registered());

  it('logs in with the right password and sets the cookie', async () => {
    const agent = request.agent(app);
    const res = await agent
      .post('/api/auth/login')
      .send({ email: valid.email, password: valid.password });
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ name: 'Asha Rao', email: valid.email, role: 'patient' });
    expect(authCookie(res)).toBeDefined();

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
  });

  it('accepts the email in any case', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'ASHA@Example.com', password: valid.password });
    expect(res.status).toBe(200);
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    const wrongPw = await request(app)
      .post('/api/auth/login')
      .send({ email: valid.email, password: 'wrong-password' });
    const unknown = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: valid.password });

    for (const res of [wrongPw, unknown]) {
      expect(res.status).toBe(401);
      expect(res.body.error).toEqual({ message: 'Incorrect email or password.' });
      expect(authCookie(res)).toBeUndefined();
    }
  });

  it('rejects a missing password with 400', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: valid.email });
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ message: 'Password is required.', field: 'password' });
  });

  it('rejects an invalid email with 400', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'nope', password: 'x' });
    expect(res.status).toBe(400);
    expect(res.body.error.field).toBe('email');
  });
});

describe('GET /api/auth/me', () => {
  const notLoggedIn = { message: 'Not logged in.' };

  it('returns 401 without a cookie', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error).toEqual(notLoggedIn);
  });

  it('returns 401 for a garbage token', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'token=not-a-jwt');
    expect(res.status).toBe(401);
  });

  it('returns 401 for a token signed with another secret', async () => {
    const forged = jwt.sign({ sub: 1, role: 'doctor' }, 'some-other-secret');
    const res = await request(app).get('/api/auth/me').set('Cookie', `token=${forged}`);
    expect(res.status).toBe(401);
  });

  it('returns 401 for a tampered payload', async () => {
    const agent = await registered();
    const login = await agent
      .post('/api/auth/login')
      .send({ email: valid.email, password: valid.password });
    const token = authCookie(login).split(';')[0].slice('token='.length);
    const [header, , signature] = token.split('.');
    const payload = Buffer.from(JSON.stringify({ sub: 1, role: 'doctor' })).toString('base64url');

    const res = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `token=${header}.${payload}.${signature}`);
    expect(res.status).toBe(401);
  });

  it('returns 401 for an expired token', async () => {
    await registered();
    const expired = jwt.sign({ sub: 1, role: 'patient' }, config.jwtSecret, { expiresIn: -10 });
    const res = await request(app).get('/api/auth/me').set('Cookie', `token=${expired}`);
    expect(res.status).toBe(401);
  });

  it('returns 401 for an unsigned ("alg: none") token', async () => {
    await registered();
    const unsigned = jwt.sign({ sub: 1, role: 'patient' }, null, { algorithm: 'none' });
    const res = await request(app).get('/api/auth/me').set('Cookie', `token=${unsigned}`);
    expect(res.status).toBe(401);
  });

  it('returns 401 when the user no longer exists', async () => {
    const agent = await registered();
    await pool.query('DELETE FROM users');
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error).toEqual(notLoggedIn);
  });
});

describe('POST /api/auth/logout', () => {
  it('clears the cookie so /me returns 401', async () => {
    const agent = await registered();
    const res = await agent.post('/api/auth/logout');
    expect(res.status).toBe(204);
    expect(authCookie(res)).toMatch(/Expires=Thu, 01 Jan 1970/);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(401);
  });

  it('works even when not logged in', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(204);
  });
});
