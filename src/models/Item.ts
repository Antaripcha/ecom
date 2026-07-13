import { Schema, model, Document, Types } from 'mongoose';
import slugify from 'slugify';

export interface IItem extends Document {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  price: number;
  discountPrice?: number;
  category: Types.ObjectId;
  brand?: string;
  sku: string;
  stock: number;
  images: string[];
  attributes: Record<string, string>;
  ratingsAverage: number;
  ratingsCount: number;
  isActive: boolean;
  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const itemSchema = new Schema<IItem>(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, unique: true, index: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    discountPrice: { type: Number, min: 0 },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    brand: { type: String, trim: true },
    sku: { type: String, unique: true, required: true },
    stock: { type: Number, required: true, min: 0, default: 0 },
    images: { type: [String], default: [] },
    attributes: { type: Schema.Types.Mixed, default: {} },
    ratingsAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingsCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true },
);

itemSchema.pre('validate', function (next) {
  if (this.isModified('name') || this.isNew) {
    this.slug = `${slugify(this.name, { lower: true, strict: true })}-${Date.now().toString(36)}`;
  }
  next();
});

itemSchema.index({ name: 'text', description: 'text', brand: 'text' });
itemSchema.index({ price: 1 });

export const Item = model<IItem>('Item', itemSchema);
