const pool = require('../src/db/pool');
const { resetDb } = require('./helpers');

beforeEach(resetDb);

afterAll(() => pool.end());
