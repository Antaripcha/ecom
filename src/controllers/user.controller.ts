import { Request, Response } from 'express';
import { User } from '@models/User';
import { ApiError } from '@utils/ApiError';
import { ApiResponse } from '@utils/ApiResponse';
import { asyncHandler } from '@utils/asyncHandler';
import { getPagination, buildMeta } from '@utils/pagination';

// ---- Self-service (any authenticated user) ----

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  const { name, phone, avatar } = req.body;
  const user = await User.findByIdAndUpdate(
    req.user!.id,
    { $set: { name, phone, avatar } },
    { new: true, runValidators: true },
  );
  if (!user) throw ApiError.notFound('User not found');
  res.status(200).json(new ApiResponse(200, 'Profile updated', user));
});

export const addAddress = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.id);
  if (!user) throw ApiError.notFound('User not found');

  if (req.body.isDefault) {
    user.addresses.forEach((a) => {
      a.isDefault = false;
    });
  }

  user.addresses.push(req.body);
  await user.save();

  res.status(201).json(new ApiResponse(201, 'Address added', user.addresses));
});

export const removeAddress = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.user!.id);
  if (!user) throw ApiError.notFound('User not found');

  user.addresses = user.addresses.filter(
    (a) => a._id?.toString() !== req.params.addressId,
  ) as typeof user.addresses;
  await user.save();

  res.status(200).json(new ApiResponse(200, 'Address removed', user.addresses));
});

// ---- Admin only ----

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = getPagination(req);
  const filter: Record<string, unknown> = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.search) {
    filter.$or = [
      { name: { $regex: req.query.search, $options: 'i' } },
      { email: { $regex: req.query.search, $options: 'i' } },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  res.status(200).json(new ApiResponse(200, 'Users fetched', users, buildMeta(total, page, limit)));
});

export const getUserById = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found');
  res.status(200).json(new ApiResponse(200, 'User fetched', user));
});

export const updateUserRole = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { role: req.body.role },
    { new: true, runValidators: true },
  );
  if (!user) throw ApiError.notFound('User not found');
  res.status(200).json(new ApiResponse(200, 'User role updated', user));
});

export const deactivateUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
  if (!user) throw ApiError.notFound('User not found');
  res.status(200).json(new ApiResponse(200, 'User deactivated', user));
});

export const activateUser = asyncHandler(async (req: Request, res: Response) => {
  const user = await User.findByIdAndUpdate(req.params.id, { isActive: true }, { new: true });
  if (!user) throw ApiError.notFound('User not found');
  res.status(200).json(new ApiResponse(200, 'User activated', user));
});
