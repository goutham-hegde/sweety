const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const env = process.env.NODE_ENV || 'development';

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name} (see server/.env.example)`);
  }
  return value;
}

const config = {
  env,
  isProduction: env === 'production',
  isTest: env === 'test',
  port: Number(process.env.PORT) || 4100,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5180',
  databaseUrl: env === 'test' ? required('TEST_DATABASE_URL') : required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  // Decides what "today" is for the "Date cannot be in the future" rule.
  appTimezone: validTimezone(process.env.APP_TIMEZONE || 'Asia/Kolkata'),
};

function validTimezone(timeZone) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
  } catch {
    throw new Error(`APP_TIMEZONE is not a valid IANA timezone: ${timeZone}`);
  }
  return timeZone;
}

module.exports = config;
