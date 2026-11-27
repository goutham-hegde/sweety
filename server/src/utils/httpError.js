// Throw this from routes/services for expected errors (validation, auth, not found).
// `field` is optional and tells the client which input the message belongs to.
class HttpError extends Error {
  constructor(status, message, field) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.field = field;
  }
}

module.exports = HttpError;
