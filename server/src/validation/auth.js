const HttpError = require('../utils/httpError');

const NAME_MAX = 50;
const EMAIL_MAX = 254; // the longest address the email RFCs allow
const PASSWORD_MIN = 8;
const PASSWORD_MAX_BYTES = 72; // bcrypt silently ignores everything after 72 bytes

// Deliberately loose: something@something.tld with no spaces. The real check is the user receiving mail.
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const str = (value) => (typeof value === 'string' ? value : '');

function cleanEmail(value) {
  const email = str(value).trim().toLowerCase();
  if (!email || email.length > EMAIL_MAX || !EMAIL_RE.test(email)) {
    throw new HttpError(400, 'Enter a valid email address.', 'email');
  }
  return email;
}

// Returns { name, email, password } or throws HttpError(400, message, field).
function validateRegister(body = {}) {
  const name = str(body.name).trim();
  if (!name) throw new HttpError(400, 'Name is required.', 'name');
  if (name.length > NAME_MAX) {
    throw new HttpError(400, `Name must be at most ${NAME_MAX} characters.`, 'name');
  }

  const email = cleanEmail(body.email);

  // Passwords are not trimmed: spaces are valid password characters.
  const password = str(body.password);
  if (password.length < PASSWORD_MIN) {
    throw new HttpError(400, `Password must be at least ${PASSWORD_MIN} characters.`, 'password');
  }
  if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) {
    throw new HttpError(
      400,
      `Password must be at most ${PASSWORD_MAX_BYTES} characters.`,
      'password',
    );
  }

  return { name, email, password };
}

// Returns { email, password } or throws HttpError(400, message, field).
// No length rules here: login only needs to compare against what is stored.
function validateLogin(body = {}) {
  const email = cleanEmail(body.email);
  const password = str(body.password);
  if (!password) throw new HttpError(400, 'Password is required.', 'password');
  return { email, password };
}

module.exports = { validateRegister, validateLogin, PASSWORD_MIN, NAME_MAX };
