import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';

export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let details = err.details || null;

  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
    details = null;
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    message = details[0]?.message || 'Validation failed';
  } else if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    message = field === 'email' ? 'An account with this email already exists.' : `Duplicate value for ${field}.`;
    details = [{ field, message }];
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = err.name === 'TokenExpiredError'
      ? 'Your session has expired. Please sign in again.'
      : 'Invalid authentication token.';
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON request body.';
  }

  if (statusCode >= 500 && env.isProduction) {
    message = 'Something went wrong on the server. Please try again later.';
  }

  const response = { success: false, message };
  if (details) response.errors = details;
  if (!env.isProduction && statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[Server Error]', err);
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
}
