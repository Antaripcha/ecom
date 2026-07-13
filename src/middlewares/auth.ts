import { Request, Response, NextFunction } from 'express';
import { ApiError } from '@utils/ApiError';
import { verifyAccessToken } from '@utils/jwt';
import { User } from '@models/User';
import { asyncHandler } from '@utils/asyncHandler';

/**
 * Verifies the JWT access token sent either via the Authorization header
 * (Bearer scheme) or an httpOnly cookie, and attaches { id, role } to req.user.
 */
export const authenticate = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  let token: string | undefined;

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (req.cookies?.accessToken) {
    token = req.cookies.accessToken;
  }

  if (!token) {
    throw ApiError.unauthorized('Authentication token missing');
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw ApiError.unauthorized('Invalid or expired token');
  }

  const user = await User.findById(payload.id).select('_id role isActive');
  if (!user || !user.isActive) {
    throw ApiError.unauthorized('User no longer exists or is inactive');
  }

  req.user = { id: user._id.toString(), role: user.role };
  next();
});

/**
 * Optional auth: attaches req.user if a valid token is present, but does not
 * fail the request when it is missing/invalid. Useful for public endpoints
 * that behave differently for logged-in users.
 */
export const optionalAuthenticate = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const authHeader = req.headers.authorization;
  let token: string | undefined;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (req.cookies?.accessToken) {
    token = req.cookies.accessToken;
  }

  if (!token) return next();

  try {
    const payload = verifyAccessToken(token);
    const user = await User.findById(payload.id).select('_id role isActive');
    if (user && user.isActive) {
      req.user = { id: user._id.toString(), role: user.role };
    }
  } catch {
    // ignore invalid token for optional auth
  }

  next();
});
