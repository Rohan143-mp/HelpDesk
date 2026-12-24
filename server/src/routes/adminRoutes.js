import { Router } from 'express';
import {
  getAdminDashboard,
  listAssignableAgents,
  listUsers,
  createUser,
  updateUser,
} from '../controllers/adminController.js';
import { protect, authorize } from '../middleware/auth.js';
import {
  validateBody,
  validateQuery,
  validateObjectId,
} from '../middleware/validate.js';
import {
  createUserSchema,
  updateUserSchema,
  listUsersQuerySchema,
} from '../validators/adminValidator.js';

const router = Router();

router.use(protect, authorize('admin'));

router.get('/dashboard', getAdminDashboard);
router.get('/agents', listAssignableAgents);

router
  .route('/users')
  .get(validateQuery(listUsersQuerySchema), listUsers)
  .post(validateBody(createUserSchema), createUser);

router.patch(
  '/users/:id',
  validateObjectId('id'),
  validateBody(updateUserSchema),
  updateUser
);

export default router;
