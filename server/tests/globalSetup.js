// Runs once before the whole test run: bring the test database schema up to date.
module.exports = async () => {
  process.env.NODE_ENV = 'test';
  const migrate = require('../src/db/migrate');
  await migrate({ log: () => {} });
};
