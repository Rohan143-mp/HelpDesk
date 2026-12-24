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
    // Leave optional fields undefined so MongoDB skips saving empty nulls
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

// Speeds up both public and full ticket timelines sorted oldest-first
activityLogSchema.index({ ticketId: 1, isInternal: 1, createdAt: 1 });
// Speeds up the recent activity feeds on dashboards
activityLogSchema.index({ createdAt: -1 });

export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
