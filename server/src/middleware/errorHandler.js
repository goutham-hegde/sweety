const HttpError = require('../utils/httpError');

// Every error response has the shape: { error: { message, field? } }

function notFound(req, res) {
  res.status(404).json({ error: { message: `Route not found: ${req.method} ${req.originalUrl}` } });
}

// Express recognises error handlers by their 4 arguments, so _next must stay.
function errorHandler(err, req, res, _next) {
  if (err instanceof HttpError) {
    const body = { message: err.message };
    if (err.field) body.field = err.field;
    return res.status(err.status).json({ error: body });
  }

  // Malformed JSON body (thrown by express.json)
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { message: 'Request body is not valid JSON.' } });
  }

  console.error(err);
  return res.status(500).json({ error: { message: 'Something went wrong. Please try again.' } });
}

module.exports = { notFound, errorHandler };
