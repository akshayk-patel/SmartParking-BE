/**
 * Standard API response helpers.
 */
function success(res, data, statusCode = 200) {
  return res.status(statusCode).json(data);
}

function error(res, message, statusCode = 500, code = null) {
  const body = { error: message };
  if (code) body.code = code;
  return res.status(statusCode).json(body);
}

module.exports = { success, error };
