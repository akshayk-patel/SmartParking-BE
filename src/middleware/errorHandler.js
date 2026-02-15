/**
 * Global error handler. Sends JSON error response and logs.
 */
function errorHandler(err, req, res, next) {
  console.error(err);

  const statusCode = err.statusCode || 500;
  const message = err.expose !== false && statusCode < 500 ? err.message : 'Internal server error';

  res.status(statusCode).json({
    error: message,
    ...(err.code && { code: err.code }),
  });
}

module.exports = errorHandler;
