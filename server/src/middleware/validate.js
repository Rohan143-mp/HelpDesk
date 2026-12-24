import mongoose from 'mongoose';
import { ApiError } from '../utils/ApiError.js';

function formatZodIssues(issues) {
  return issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));
}

export const validateBody = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const details = formatZodIssues(result.error.issues);
    return next(new ApiError(400, details[0]?.message || 'Validation failed', details));
  }
  req.body = result.data;
  return next();
};

export const validateQuery = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.query);
  if (!result.success) {
    const details = formatZodIssues(result.error.issues);
    return next(new ApiError(400, details[0]?.message || 'Invalid query parameters', details));
  }
  req.validatedQuery = result.data;
  return next();
};

export const validateObjectId = (paramName = 'id') => (req, _res, next) => {
  const value = req.params[paramName];
  if (!mongoose.Types.ObjectId.isValid(value)) {
    return next(new ApiError(400, `Invalid ${paramName} format.`));
  }
  return next();
};
