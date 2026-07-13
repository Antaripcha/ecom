import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { Payment } from '@models/Payment';
import { Order } from '@models/Order';
import { ApiError } from '@utils/ApiError';
import { ApiResponse } from '@utils/ApiResponse';
import { asyncHandler } from '@utils/asyncHandler';
import { env } from '@config/env';

/**
 * NOTE: This is a MOCK payment gateway integration meant to demonstrate the
 * payment flow/architecture (initiate -> verify/webhook -> capture -> refund).
 * Swap `simulateGatewayCharge` / `simulateGatewayRefund` with real calls to
 * Stripe/Razorpay/PayPal etc. in a production setup.
 */

const simulateGatewayCharge = async (amount: number) => {
  // Simulate network latency & a near-always-success gateway response
  await new Promise((r) => setTimeout(r, 50));
  const success = amount > 0;
  return {
    success,
    gatewayTransactionId: `gw_${uuidv4()}`,
    raw: { amount, currency: 'INR', simulated: true },
  };
};

const simulateGatewayRefund = async (transactionId: string, amount: number) => {
  await new Promise((r) => setTimeout(r, 50));
  return {
    success: true,
    refundId: `rf_${uuidv4()}`,
    raw: { transactionId, amount, simulated: true },
  };
};

export const initiatePayment = asyncHandler(async (req: Request, res: Response) => {
  const { orderId, method } = req.body as { orderId: string; method: string };

  const order = await Order.findById(orderId);
  if (!order) throw ApiError.notFound('Order not found');

  const isOwner = order.user.toString() === req.user!.id;
  if (!isOwner) throw ApiError.forbidden('You cannot pay for this order');

  if (order.paymentStatus === 'paid') {
    throw ApiError.conflict('Order has already been paid');
  }

  const transactionId = `txn_${uuidv4()}`;

  const payment = await Payment.create({
    order: order._id,
    user: req.user!.id,
    amount: order.totalAmount,
    method,
    status: 'created',
    transactionId,
  });

  order.payment = payment._id;
  await order.save();

  // For COD, mark as created but not captured until delivery
  res.status(201).json(
    new ApiResponse(201, 'Payment initiated', {
      paymentId: payment._id,
      transactionId,
      amount: payment.amount,
      method: payment.method,
      // In a real integration, this would be a gateway checkout URL / client secret
      gatewayKey: env.PAYMENT_GATEWAY_KEY,
    }),
  );
});

export const verifyPayment = asyncHandler(async (req: Request, res: Response) => {
  const { transactionId, status } = req.body as { transactionId: string; status: 'success' | 'failure' };

  const payment = await Payment.findOne({ transactionId });
  if (!payment) throw ApiError.notFound('Payment record not found');

  if (payment.method === 'cod') {
    throw ApiError.badRequest('Cash on Delivery payments are settled on delivery, not verified online');
  }

  if (status === 'failure') {
    payment.status = 'failed';
    payment.failureReason = 'Payment declined by gateway (simulated)';
    await payment.save();

    await Order.findByIdAndUpdate(payment.order, { paymentStatus: 'failed' });

    return res.status(200).json(new ApiResponse(200, 'Payment failed', payment));
  }

  const gatewayResult = await simulateGatewayCharge(payment.amount);
  if (!gatewayResult.success) {
    payment.status = 'failed';
    payment.failureReason = 'Gateway declined the charge';
    await payment.save();
    await Order.findByIdAndUpdate(payment.order, { paymentStatus: 'failed' });
    throw ApiError.badRequest('Payment could not be processed');
  }

  payment.status = 'captured';
  payment.paidAt = new Date();
  payment.gatewayResponse = gatewayResult.raw;
  await payment.save();

  const order = await Order.findById(payment.order);
  if (order) {
    order.paymentStatus = 'paid';
    if (order.status === 'pending') {
      order.status = 'processing';
      order.statusHistory.push({ status: 'processing', changedAt: new Date(), note: 'Payment captured' });
    }
    await order.save();
  }

  res.status(200).json(new ApiResponse(200, 'Payment verified and captured', payment));
});

export const getPaymentById = asyncHandler(async (req: Request, res: Response) => {
  const payment = await Payment.findById(req.params.id).populate('order');
  if (!payment) throw ApiError.notFound('Payment not found');

  const isOwner = payment.user.toString() === req.user!.id;
  if (!isOwner && req.user!.role !== 'admin') {
    throw ApiError.forbidden('You do not have access to this payment');
  }

  res.status(200).json(new ApiResponse(200, 'Payment fetched', payment));
});

export const getMyPayments = asyncHandler(async (req: Request, res: Response) => {
  const payments = await Payment.find({ user: req.user!.id }).sort({ createdAt: -1 }).populate('order', 'orderNumber totalAmount');
  res.status(200).json(new ApiResponse(200, 'Payments fetched', payments));
});

export const refundPayment = asyncHandler(async (req: Request, res: Response) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw ApiError.notFound('Payment not found');

  if (payment.status !== 'captured') {
    throw ApiError.badRequest('Only captured payments can be refunded');
  }

  const refundAmount = req.body.amount ?? payment.amount;
  if (refundAmount > payment.amount) {
    throw ApiError.badRequest('Refund amount cannot exceed the original payment amount');
  }

  const gatewayResult = await simulateGatewayRefund(payment.transactionId, refundAmount);

  payment.status = 'refunded';
  payment.refundedAt = new Date();
  payment.refundAmount = refundAmount;
  await payment.save();

  await Order.findByIdAndUpdate(payment.order, { paymentStatus: 'refunded' });

  res.status(200).json(new ApiResponse(200, 'Payment refunded', { payment, gateway: gatewayResult }));
});
