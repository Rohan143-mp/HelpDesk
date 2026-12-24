import mongoose from 'mongoose';
import { ACTIVITY_ACTIONS } from '../utils/constants.js';

const activityLogSchema = new mongoose.Schema(
  {
    ticketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true,
    },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      required: true,
      enum: ACTIVITY_ACTIONS,
    },
    // Use undefined defaults so omitted keys are not persisted as null bytes in BSON
    field: {
      type: String,
      default: undefined,
    },
    oldValue: {
      type: String,
      default: undefined,
    },
    newValue: {
      type: String,
      default: undefined,
    },
    details: {
      type: String,
      default: '',
      maxlength: 500,
    },
    isInternal: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    versionKey: false,
  }
);

// Covers both user-filtered and full chronological ticket timelines
activityLogSchema.index({ ticketId: 1, isInternal: 1, createdAt: 1 });
// Covers global & dashboard recent activity feeds
activityLogSchema.index({ createdAt: -1 });

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
