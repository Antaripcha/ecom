import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { ApiError } from '@utils/ApiError';
import { logger } from '@config/logger';
import { env } from '@config/env';

export const notFoundHandler = (req: Request, _res: Response, next: NextFunction): void => {
  next(ApiError.notFound(`Route not found - ${req.method} ${req.originalUrl}`));
};

/**
 * Normalizes known error types (Mongoose validation/cast/duplicate-key,
 * JWT errors, zod-derived ApiErrors) into a consistent ApiError shape,
 * then sends a uniform JSON error response.
 */
export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
): void => {
  let error = err;

  if (error instanceof mongoose.Error.ValidationError) {
    const messages = Object.values(error.errors).map((e) => e.message);
    error = new ApiError(400, 'Validation failed', messages);
  } else if (error instanceof mongoose.Error.CastError) {
    error = ApiError.badRequest(`Invalid value for field '${error.path}': ${error.value}`);
  } else if ((error as { code?: number }).code === 11000) {
    const keyValue = (error as { keyValue?: Record<string, unknown> }).keyValue ?? {};
    const field = Object.keys(keyValue)[0];
    error = ApiError.conflict(`Duplicate value for field '${field}'`);
  } else if ((error as Error).name === 'JsonWebTokenError') {
    error = ApiError.unauthorized('Invalid token');
  } else if ((error as Error).name === 'TokenExpiredError') {
    error = ApiError.unauthorized('Token expired');
  } else if (!(error instanceof ApiError)) {
    const message = error instanceof Error ? error.message : 'Something went wrong';
    error = new ApiError(500, message);
  }

  const apiError = error as ApiError;

  if (apiError.statusCode >= 500) {
    logger.error(apiError.stack ?? apiError.message);
  } else if (!env.isProd) {
    logger.debug(apiError.message);
  }

  res.status(apiError.statusCode).json({
    success: false,
    statusCode: apiError.statusCode,
    message: apiError.message,
    errors: apiError.errors,
    stack: env.isProd ? undefined : apiError.stack,
  });
};
