import { Router } from 'express';
import * as orderController from '@controllers/order.controller';
import { authenticate } from '@middlewares/auth';
import { authorize } from '@middlewares/authorize';
import { validate } from '@middlewares/validate';
import { createOrderSchema, updateOrderStatusSchema, cancelOrderSchema } from '@validators/order.validator';

const router = Router();

router.use(authenticate);

// User
router.post('/', validate(createOrderSchema), orderController.createOrder);
router.get('/my-orders', orderController.getMyOrders);
router.get('/:id', orderController.getOrderById);
router.patch('/:id/cancel', validate(cancelOrderSchema), orderController.cancelOrder);

// Admin
router.get('/', authorize('admin'), orderController.listAllOrders);
router.patch('/:id/status', authorize('admin'), validate(updateOrderStatusSchema), orderController.updateOrderStatus);

export default router;
