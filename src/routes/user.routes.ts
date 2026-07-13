import { Router } from 'express';
import * as userController from '@controllers/user.controller';
import { authenticate } from '@middlewares/auth';
import { authorize } from '@middlewares/authorize';
import { validate } from '@middlewares/validate';
import { updateProfileSchema, addAddressSchema, updateUserRoleSchema } from '@validators/user.validator';

const router = Router();

router.use(authenticate);

// Self-service
router.patch('/me', validate(updateProfileSchema), userController.updateProfile);
router.post('/me/addresses', validate(addAddressSchema), userController.addAddress);
router.delete('/me/addresses/:addressId', userController.removeAddress);

// Admin management
router.get('/', authorize('admin'), userController.listUsers);
router.get('/:id', authorize('admin'), userController.getUserById);
router.patch('/:id/role', authorize('admin'), validate(updateUserRoleSchema), userController.updateUserRole);
router.patch('/:id/deactivate', authorize('admin'), userController.deactivateUser);
router.patch('/:id/activate', authorize('admin'), userController.activateUser);

export default router;
