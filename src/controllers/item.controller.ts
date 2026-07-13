import { Request, Response } from 'express';
import { Item } from '@models/Item';
import { Category } from '@models/Category';
import { ApiError } from '@utils/ApiError';
import { ApiResponse } from '@utils/ApiResponse';
import { asyncHandler } from '@utils/asyncHandler';
import { getPagination, buildMeta } from '@utils/pagination';

export const createItem = asyncHandler(async (req: Request, res: Response) => {
  const category = await Category.findById(req.body.category);
  if (!category) throw ApiError.badRequest('Invalid category');

  const item = await Item.create({ ...req.body, createdBy: req.user!.id });
  res.status(201).json(new ApiResponse(201, 'Item created', item));
});

export const listItems = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = getPagination(req);
  const filter: Record<string, unknown> = { isActive: true };

  if (req.query.category) filter.category = req.query.category;
  if (req.query.brand) filter.brand = { $regex: req.query.brand, $options: 'i' };
  if (req.query.search) filter.$text = { $search: req.query.search as string };

  if (req.query.minPrice || req.query.maxPrice) {
    filter.price = {};
    if (req.query.minPrice) (filter.price as Record<string, number>).$gte = Number(req.query.minPrice);
    if (req.query.maxPrice) (filter.price as Record<string, number>).$lte = Number(req.query.maxPrice);
  }

  let sort: Record<string, 1 | -1> = { createdAt: -1 };
  switch (req.query.sort) {
    case 'price_asc':
      sort = { price: 1 };
      break;
    case 'price_desc':
      sort = { price: -1 };
      break;
    case 'rating':
      sort = { ratingsAverage: -1 };
      break;
    case 'oldest':
      sort = { createdAt: 1 };
      break;
    default:
      break;
  }

  const [items, total] = await Promise.all([
    Item.find(filter).sort(sort).skip(skip).limit(limit).populate('category', 'name slug'),
    Item.countDocuments(filter),
  ]);

  res.status(200).json(new ApiResponse(200, 'Items fetched', items, buildMeta(total, page, limit)));
});

export const getItem = asyncHandler(async (req: Request, res: Response) => {
  const query = isValidId(req.params.id) ? { _id: req.params.id } : { slug: req.params.id };
  const item = await Item.findOne(query).populate('category', 'name slug');
  if (!item) throw ApiError.notFound('Item not found');
  res.status(200).json(new ApiResponse(200, 'Item fetched', item));
});

export const updateItem = asyncHandler(async (req: Request, res: Response) => {
  if (req.body.category) {
    const category = await Category.findById(req.body.category);
    if (!category) throw ApiError.badRequest('Invalid category');
  }

  const item = await Item.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!item) throw ApiError.notFound('Item not found');
  res.status(200).json(new ApiResponse(200, 'Item updated', item));
});

export const deleteItem = asyncHandler(async (req: Request, res: Response) => {
  const item = await Item.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
  if (!item) throw ApiError.notFound('Item not found');
  res.status(200).json(new ApiResponse(200, 'Item deactivated (soft deleted)', item));
});

export const adjustStock = asyncHandler(async (req: Request, res: Response) => {
  const { quantity } = req.body as { quantity: number };
  const item = await Item.findById(req.params.id);
  if (!item) throw ApiError.notFound('Item not found');

  item.stock += quantity;
  if (item.stock < 0) throw ApiError.badRequest('Stock cannot be negative');

  await item.save();
  res.status(200).json(new ApiResponse(200, 'Stock updated', item));
});

function isValidId(id: string): boolean {
  return /^[0-9a-fA-F]{24}$/.test(id);
}
