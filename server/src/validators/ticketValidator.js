import { z } from 'zod';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '../utils/constants.js';

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

export const createTicketSchema = z.object({
  title: z
    .string({ required_error: 'Title is required' })
    .trim()
    .min(5, 'Title must be at least 5 characters')
    .max(140, 'Title cannot exceed 140 characters'),
  description: z
    .string({ required_error: 'Description is required' })
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(4000, 'Description cannot exceed 4000 characters'),
  category: z.enum(TICKET_CATEGORIES, {
    errorMap: () => ({ message: 'Please select a valid category' }),
  }),
  priority: z
    .enum(TICKET_PRIORITIES, {
      errorMap: () => ({ message: 'Priority must be Low, Medium, High, or Critical' }),
    })
    .default('Medium'),
});

export const updateTicketSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(5, 'Title must be at least 5 characters')
      .max(140, 'Title cannot exceed 140 characters')
      .optional(),
    description: z
      .string()
      .trim()
      .min(10, 'Description must be at least 10 characters')
      .max(4000, 'Description cannot exceed 4000 characters')
      .optional(),
    category: z.enum(TICKET_CATEGORIES).optional(),
    priority: z.enum(TICKET_PRIORITIES).optional(),
    status: z.enum(TICKET_STATUSES).optional(),
    assignedTo: z
      .union([
        z.string().regex(objectIdRegex, 'Invalid agent ID'),
        z.null(),
      ])
      .optional(),
    isArchived: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one field to update',
  });

export const assignTicketSchema = z.object({
  assignedTo: z.union([
    z.string().regex(objectIdRegex, 'Invalid agent ID'),
    z.null(),
  ]),
});

export const updateStatusSchema = z.object({
  status: z.enum(TICKET_STATUSES, {
    errorMap: () => ({ message: 'Status must be Open, In Progress, Resolved, or Closed' }),
  }),
});

export const createCommentSchema = z.object({
  message: z
    .string({ required_error: 'Message is required' })
    .trim()
    .min(1, 'Comment cannot be empty')
    .max(3000, 'Comment cannot exceed 3000 characters'),
  isInternal: z.boolean().optional().default(false),
});

export const listTicketsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: z.enum(TICKET_STATUSES).optional(),
  priority: z.enum(TICKET_PRIORITIES).optional(),
  category: z.enum(TICKET_CATEGORIES).optional(),
  assignedTo: z
    .string()
    .trim()
    .refine(
      (val) => val === 'unassigned' || objectIdRegex.test(val),
      'assignedTo must be "unassigned" or a valid user ID'
    )
    .optional(),
  scope: z.enum(['all', 'assigned', 'unassigned', 'mine']).optional(),
  includeArchived: z.enum(['true', 'false']).optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'priority', 'status']).optional().default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(10),
});
