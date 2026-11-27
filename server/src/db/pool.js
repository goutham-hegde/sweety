const { Pool, types } = require('pg');
const config = require('../config');

// Postgres DATE (OID 1082) -> keep it as a 'YYYY-MM-DD' string.
// By default pg builds a JS Date at *local* midnight, which shifts the day
// when the server and client run in different timezones.
types.setTypeParser(1082, (value) => value);

const pool = new Pool({ connectionString: config.databaseUrl });

module.exports = pool;
