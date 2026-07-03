const { serverError } = require('../utils/response');

const errorHandler = (err, req, res, next) => {
  console.error(err);
  if (res.headersSent) return next(err);
  return serverError(res, err.message || 'Internal server error');
};

module.exports = errorHandler;
