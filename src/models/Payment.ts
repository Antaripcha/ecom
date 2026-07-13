import { Schema, model, Document, Types } from 'mongoose';

export type PaymentMethod = 'card' | 'upi' | 'netbanking' | 'cod' | 'wallet';
export type PaymentGatewayStatus = 'created' | 'authorized' | 'captured' | 'failed' | 'refunded';

export interface IPayment extends Document {
  _id: Types.ObjectId;
  order: Types.ObjectId;
  user: Types.ObjectId;
  amount: number;
  currency: string;
  method: PaymentMethod;
  status: PaymentGatewayStatus;
  transactionId: string;
  gatewayResponse?: Record<string, unknown>;
  paidAt?: Date;
  refundedAt?: Date;
  refundAmount?: number;
  failureReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true, index: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'INR' },
    method: {
      type: String,
      enum: ['card', 'upi', 'netbanking', 'cod', 'wallet'],
      required: true,
    },
    status: {
      type: String,
      enum: ['created', 'authorized', 'captured', 'failed', 'refunded'],
      default: 'created',
    },
    transactionId: { type: String, required: true, unique: true },
    gatewayResponse: { type: Schema.Types.Mixed },
    paidAt: { type: Date },
    refundedAt: { type: Date },
    refundAmount: { type: Number },
    failureReason: { type: String },
  },
  { timestamps: true },
);

export const Payment = model<IPayment>('Payment', paymentSchema);
