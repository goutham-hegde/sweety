const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const config = require('./config');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Over plain http (local Docker), HSTS and "upgrade-insecure-requests" would push the browser to https.
app.use(
  helmet(
    config.https
      ? {}
      : {
          strictTransportSecurity: false,
          contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
        },
  ),
);
app.use(cors({ origin: config.clientUrl, credentials: true }));
app.use(express.json({ limit: '10kb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/readings', require('./routes/readings'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api', require('./routes/myDoctor')); // /api/doctors and /api/my-doctor (patients)
app.use('/api/doctor', require('./routes/doctor')); // /api/doctor/patients/... (doctors)

// In the Docker image the API also serves the built React app. Any other GET outside /api gets
// index.html, so the app's own routes (/readings, /reports) work on refresh.
if (config.clientDist) {
  app.use(express.static(config.clientDist));
  app.get(/^\/(?!api(\/|$)).*/, (req, res) => {
    res.sendFile(path.join(config.clientDist, 'index.html'));
  });
}

app.use(notFound);
app.use(errorHandler);

module.exports = app;
