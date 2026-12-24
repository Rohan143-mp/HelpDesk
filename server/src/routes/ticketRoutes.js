import { Router } from 'express';
import {
  listTickets,
  createTicket,
  getTicketById,
  updateTicket,
  assignTicket,
  updateTicketStatus,
  toggleArchiveTicket,
  deleteTicket,
  getComments,
  addComment,
  getTicketActivity,
} from '../controllers/ticketController.js';
import { protect, authorize } from '../middleware/auth.js';
import {
  validateBody,
  validateQuery,
  validateObjectId,
} from '../middleware/validate.js';
import {
  createTicketSchema,
  updateTicketSchema,
  assignTicketSchema,
  updateStatusSchema,
  createCommentSchema,
  listTicketsQuerySchema,
} from '../validators/ticketValidator.js';

const router = Router();

router.use(protect);

router
  .route('/')
  .get(validateQuery(listTicketsQuerySchema), listTickets)
  .post(validateBody(createTicketSchema), createTicket);

router
  .route('/:id')
  .get(validateObjectId('id'), getTicketById)
  .patch(validateObjectId('id'), validateBody(updateTicketSchema), updateTicket)
  .delete(validateObjectId('id'), authorize('admin'), deleteTicket);

router.patch(
  '/:id/assign',
  validateObjectId('id'),
  authorize('agent', 'admin'),
  validateBody(assignTicketSchema),
  assignTicket
);

router.patch(
  '/:id/status',
  validateObjectId('id'),
  validateBody(updateStatusSchema),
  updateTicketStatus
);

router.patch(
  '/:id/archive',
  validateObjectId('id'),
  authorize('admin'),
  toggleArchiveTicket
);

router
  .route('/:id/comments')
  .get(validateObjectId('id'), getComments)
  .post(validateObjectId('id'), validateBody(createCommentSchema), addComment);

router.get('/:id/activity', validateObjectId('id'), getTicketActivity);

export default router;
