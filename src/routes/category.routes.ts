import { Router } from 'express';
import * as categoryController from '@controllers/category.controller';
import { authenticate } from '@middlewares/auth';
import { authorize } from '@middlewares/authorize';
import { validate } from '@middlewares/validate';
import { createCategorySchema, updateCategorySchema } from '@validators/category.validator';

const router = Router();

// Public
router.get('/', categoryController.listCategories);
router.get('/:id', categoryController.getCategory);

// Admin only
router.post('/', authenticate, authorize('admin'), validate(createCategorySchema), categoryController.createCategory);
router.patch('/:id', authenticate, authorize('admin'), validate(updateCategorySchema), categoryController.updateCategory);
router.delete('/:id', authenticate, authorize('admin'), categoryController.deleteCategory);

export default router;
