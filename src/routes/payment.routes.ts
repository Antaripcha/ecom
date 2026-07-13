import { Router } from 'express';
import * as paymentController from '@controllers/payment.controller';
import { authenticate } from '@middlewares/auth';
import { authorize } from '@middlewares/authorize';
import { validate } from '@middlewares/validate';
import {
  initiatePaymentSchema,
  verifyPaymentSchema,
  refundPaymentSchema,
} from '@validators/payment.validator';

const router = Router();

router.use(authenticate);

router.post('/initiate', validate(initiatePaymentSchema), paymentController.initiatePayment);
router.post('/verify', validate(verifyPaymentSchema), paymentController.verifyPayment);
router.get('/my-payments', paymentController.getMyPayments);
router.get('/:id', paymentController.getPaymentById);
router.patch('/:id/refund', authorize('admin'), validate(refundPaymentSchema), paymentController.refundPayment);

export default router;
