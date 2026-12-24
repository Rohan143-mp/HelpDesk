import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema(
  {
    ticketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    message: {
      type: String,
      required: [true, 'Comment message is required'],
      trim: true,
      minlength: [1, 'Message cannot be empty'],
      maxlength: [3000, 'Message cannot exceed 3000 characters'],
    },
    isInternal: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Single ESR compound index covers both staff (all comments) and user (isInternal: false) timelines sorted by time
commentSchema.index({ ticketId: 1, isInternal: 1, createdAt: 1 });

export const Comment = mongoose.model('Comment', commentSchema);
