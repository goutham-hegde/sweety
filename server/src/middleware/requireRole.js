const HttpError = require('../utils/httpError');

// Use after requireAuth. Lets the request through only for users with the given role.
function requireRole(role) {
  return function checkRole(req, res, next) {
    if (req.user?.role === role) return next();
    return next(new HttpError(403, "You don't have access to this."));
  };
}

module.exports = requireRole;
