import { Request, Response } from 'express';
import { Category } from '@models/Category';
import { Item } from '@models/Item';
import { ApiError } from '@utils/ApiError';
import { ApiResponse } from '@utils/ApiResponse';
import { asyncHandler } from '@utils/asyncHandler';
import { getPagination, buildMeta } from '@utils/pagination';

export const createCategory = asyncHandler(async (req: Request, res: Response) => {
  const category = await Category.create(req.body);
  res.status(201).json(new ApiResponse(201, 'Category created', category));
});

export const listCategories = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = getPagination(req, 20);
  const filter: Record<string, unknown> = {};
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
  if (req.query.search) filter.name = { $regex: req.query.search, $options: 'i' };

  const [categories, total] = await Promise.all([
    Category.find(filter).sort({ name: 1 }).skip(skip).limit(limit).populate('parent', 'name slug'),
    Category.countDocuments(filter),
  ]);

  res.status(200).json(new ApiResponse(200, 'Categories fetched', categories, buildMeta(total, page, limit)));
});

export const getCategory = asyncHandler(async (req: Request, res: Response) => {
  const query = isValidId(req.params.id) ? { _id: req.params.id } : { slug: req.params.id };
  const category = await Category.findOne(query).populate('parent', 'name slug');

  if (!category) throw ApiError.notFound('Category not found');
  res.status(200).json(new ApiResponse(200, 'Category fetched', category));
});

export const updateCategory = asyncHandler(async (req: Request, res: Response) => {
  const category = await Category.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!category) throw ApiError.notFound('Category not found');
  res.status(200).json(new ApiResponse(200, 'Category updated', category));
});

export const deleteCategory = asyncHandler(async (req: Request, res: Response) => {
  const inUse = await Item.exists({ category: req.params.id });
  if (inUse) {
    throw ApiError.conflict('Cannot delete a category that still has items. Reassign or remove items first.');
  }

  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) throw ApiError.notFound('Category not found');
  res.status(200).json(new ApiResponse(200, 'Category deleted'));
});

function isValidId(id: string): boolean {
  return /^[0-9a-fA-F]{24}$/.test(id);
}
