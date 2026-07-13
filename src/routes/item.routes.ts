import { Router } from 'express';
import * as itemController from '@controllers/item.controller';
import { authenticate } from '@middlewares/auth';
import { authorize } from '@middlewares/authorize';
import { validate } from '@middlewares/validate';
import { createItemSchema, updateItemSchema } from '@validators/item.validator';

const router = Router();

// Public
router.get('/', itemController.listItems);
router.get('/:id', itemController.getItem);

// Admin only
router.post('/', authenticate, authorize('admin'), validate(createItemSchema), itemController.createItem);
router.patch('/:id', authenticate, authorize('admin'), validate(updateItemSchema), itemController.updateItem);
router.delete('/:id', authenticate, authorize('admin'), itemController.deleteItem);
router.patch('/:id/stock', authenticate, authorize('admin'), itemController.adjustStock);

export default router;
