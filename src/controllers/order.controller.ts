import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { Order, OrderStatus } from '@models/Order';
import { Item } from '@models/Item';
import { ApiError } from '@utils/ApiError';
import { ApiResponse } from '@utils/ApiResponse';
import { asyncHandler } from '@utils/asyncHandler';
import { getPagination, buildMeta } from '@utils/pagination';

const SHIPPING_FLAT_RATE = 50;
const TAX_RATE = 0.05;

const generateOrderNumber = () => `ORD-${Date.now()}-${uuidv4().slice(0, 6).toUpperCase()}`;

// Allowed forward transitions for order status
const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

export const createOrder = asyncHandler(async (req: Request, res: Response) => {
  const { items, shippingAddress } = req.body as {
    items: { item: string; quantity: number }[];
    shippingAddress: Record<string, string>;
  };

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const orderItems = [];
    let itemsPrice = 0;

    for (const entry of items) {
      const product = await Item.findById(entry.item).session(session);
      if (!product || !product.isActive) {
        throw ApiError.badRequest(`Item ${entry.item} is not available`);
      }
      if (product.stock < entry.quantity) {
        throw ApiError.badRequest(`Insufficient stock for "${product.name}". Available: ${product.stock}`);
      }

      const unitPrice = product.discountPrice ?? product.price;
      itemsPrice += unitPrice * entry.quantity;

      orderItems.push({
        item: product._id,
        name: product.name,
        quantity: entry.quantity,
        price: unitPrice,
        image: product.images[0],
      });

      product.stock -= entry.quantity;
      await product.save({ session });
    }

    const shippingPrice = itemsPrice > 0 ? SHIPPING_FLAT_RATE : 0;
    const taxPrice = Number((itemsPrice * TAX_RATE).toFixed(2));
    const totalAmount = Number((itemsPrice + shippingPrice + taxPrice).toFixed(2));

    const [order] = await Order.create(
      [
        {
          orderNumber: generateOrderNumber(),
          user: req.user!.id,
          items: orderItems,
          shippingAddress,
          itemsPrice,
          shippingPrice,
          taxPrice,
          totalAmount,
          status: 'pending',
          paymentStatus: 'unpaid',
          statusHistory: [{ status: 'pending', changedAt: new Date() }],
        },
      ],
      { session },
    );

    await session.commitTransaction();
    session.endSession();

    res.status(201).json(new ApiResponse(201, 'Order created', order));
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    throw err;
  }
});

export const getMyOrders = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = getPagination(req);
  const filter: Record<string, unknown> = { user: req.user!.id };
  if (req.query.status) filter.status = req.query.status;

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);

  res.status(200).json(new ApiResponse(200, 'Orders fetched', orders, buildMeta(total, page, limit)));
});

export const getOrderById = asyncHandler(async (req: Request, res: Response) => {
  const order = await Order.findById(req.params.id).populate('payment');
  if (!order) throw ApiError.notFound('Order not found');

  const isOwner = order.user.toString() === req.user!.id;
  if (!isOwner && req.user!.role !== 'admin') {
    throw ApiError.forbidden('You do not have access to this order');
  }

  res.status(200).json(new ApiResponse(200, 'Order fetched', order));
});

export const listAllOrders = asyncHandler(async (req: Request, res: Response) => {
  const { page, limit, skip } = getPagination(req);
  const filter: Record<string, unknown> = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;
  if (req.query.user) filter.user = req.query.user;

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('user', 'name email'),
    Order.countDocuments(filter),
  ]);

  res.status(200).json(new ApiResponse(200, 'Orders fetched', orders, buildMeta(total, page, limit)));
});

export const updateOrderStatus = asyncHandler(async (req: Request, res: Response) => {
  const { status, note } = req.body as { status: OrderStatus; note?: string };

  const order = await Order.findById(req.params.id);
  if (!order) throw ApiError.notFound('Order not found');

  const allowed = ALLOWED_TRANSITIONS[order.status];
  if (!allowed.includes(status)) {
    throw ApiError.badRequest(`Cannot transition order from '${order.status}' to '${status}'`);
  }

  order.status = status;
  order.statusHistory.push({ status, changedAt: new Date(), note });

  if (status === 'delivered') order.deliveredAt = new Date();
  if (status === 'cancelled') order.cancelledAt = new Date();

  await order.save();

  res.status(200).json(new ApiResponse(200, 'Order status updated', order));
});

export const cancelOrder = asyncHandler(async (req: Request, res: Response) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw ApiError.notFound('Order not found');

  const isOwner = order.user.toString() === req.user!.id;
  if (!isOwner && req.user!.role !== 'admin') {
    throw ApiError.forbidden('You cannot cancel this order');
  }

  if (!['pending', 'processing'].includes(order.status)) {
    throw ApiError.badRequest(`Order in status '${order.status}' can no longer be cancelled`);
  }

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    // restock items
    for (const orderItem of order.items) {
      await Item.findByIdAndUpdate(orderItem.item, { $inc: { stock: orderItem.quantity } }, { session });
    }

    order.status = 'cancelled';
    order.cancelledAt = new Date();
    order.cancelReason = req.body.reason;
    order.statusHistory.push({ status: 'cancelled', changedAt: new Date(), note: req.body.reason });
    await order.save({ session });

    await session.commitTransaction();
    session.endSession();

    res.status(200).json(new ApiResponse(200, 'Order cancelled', order));
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    throw err;
  }
});
