import mongoose from 'mongoose';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  PRIORITY_RANK,
  TICKET_STATUSES,
  STATUS_RANK,
} from '../utils/constants.js';

const ticketSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Ticket title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [140, 'Title cannot exceed 140 characters'],
    },
    description: {
      type: String,
      required: [true, 'Ticket description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [4000, 'Description cannot exceed 4000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: TICKET_CATEGORIES,
        message: 'Invalid ticket category',
      },
      default: 'General',
    },
    priority: {
      type: String,
      enum: {
        values: TICKET_PRIORITIES,
        message: 'Priority must be Low, Medium, High, or Critical',
      },
      default: 'Medium',
    },
    priorityRank: {
      type: Number,
      default: PRIORITY_RANK.Medium,
    },
    status: {
      type: String,
      enum: {
        values: TICKET_STATUSES,
        message: 'Status must be Open, In Progress, Resolved, or Closed',
      },
      default: 'Open',
    },
    statusRank: {
      type: Number,
      default: STATUS_RANK.Open,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    // Stored right on the ticket so list views don't have to recount comments every time;
    // split in two so users never see how many internal notes exist
    publicCommentCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    internalNoteCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    firstResponseAt: {
      type: Date,
      default: undefined,
    },
    resolvedAt: {
      type: Date,
      default: undefined,
    },
    closedAt: {
      type: Date,
      default: undefined,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Compound indexes tailored to our main list and dashboard queries
ticketSchema.index({ isArchived: 1, createdAt: -1 });
ticketSchema.index({ isArchived: 1, createdBy: 1, updatedAt: -1 });
ticketSchema.index({ isArchived: 1, assignedTo: 1, status: 1, priorityRank: -1, updatedAt: -1 });
ticketSchema.index({ isArchived: 1, status: 1, priorityRank: -1, createdAt: -1 });
ticketSchema.index({ isArchived: 1, category: 1, createdAt: -1 });
// Only indexes tickets that actually have a resolved date to keep it small
ticketSchema.index(
  { resolvedAt: 1 },
  { partialFilterExpression: { resolvedAt: { $type: 'date' } } }
);
// Weighted text index so ticket ID and title matches rank above body text
ticketSchema.index(
  { ticketNumber: 'text', title: 'text', description: 'text' },
  { weights: { ticketNumber: 10, title: 5, description: 1 }, name: 'ticket_text_search' }
);

ticketSchema.pre('save', function syncRanks(next) {
  this.priorityRank = PRIORITY_RANK[this.priority] ?? PRIORITY_RANK.Medium;
  this.statusRank = STATUS_RANK[this.status] ?? STATUS_RANK.Open;
  next();
});

export const Ticket = mongoose.model('Ticket', ticketSchema);
