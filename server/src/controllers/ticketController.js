import mongoose from 'mongoose';
import { Ticket } from '../models/Ticket.js';
import { Comment } from '../models/Comment.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { User } from '../models/User.js';
import { getNextTicketNumber } from '../models/Counter.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logActivity, logActivitiesBulk } from '../utils/activityLogger.js';
import { PRIORITY_RANK, STATUS_RANK } from '../utils/constants.js';
import {
  USER_FIELDS,
  LIST_PROJECTION,
  escapeRegex,
  getIdString,
} from '../utils/helpers.js';

function canViewTicket(user, ticket) {
  if (user.role === 'admin') return true;
  const userId = user._id.toString();
  const creatorId = getIdString(ticket.createdBy);
  const assigneeId = getIdString(ticket.assignedTo);

  if (user.role === 'agent') {
    return !ticket.isArchived && (!assigneeId || assigneeId === userId || creatorId === userId);
  }
  return !ticket.isArchived && creatorId === userId;
}

function formatTicketForRole(ticket, role) {
  const { publicCommentCount = 0, internalNoteCount = 0, ...rest } = ticket;
  // Keep internal note counts hidden from regular users
  return {
    ...rest,
    commentCount: role === 'user' ? publicCommentCount : publicCommentCount + internalNoteCount,
  };
}

function applyStatusTransition(ticket, nextStatus) {
  const oldStatus = ticket.status;
  ticket.status = nextStatus;
  ticket.statusRank = STATUS_RANK[nextStatus];

  if (nextStatus === 'Resolved') {
    ticket.resolvedAt = new Date();
  } else if (nextStatus === 'Closed') {
    if (!ticket.resolvedAt) ticket.resolvedAt = new Date();
    ticket.closedAt = new Date();
  } else {
    ticket.closedAt = undefined;
    if (oldStatus === 'Resolved' || oldStatus === 'Closed') {
      ticket.resolvedAt = undefined;
    }
  }
  return oldStatus;
}

function fetchPopulatedTicket(id) {
  return Ticket.findById(id)
    .populate('createdBy', USER_FIELDS)
    .populate('assignedTo', USER_FIELDS)
    .lean();
}

async function findVisibleTicket(id, user, select = 'createdBy assignedTo isArchived firstResponseAt') {
  const ticket = await Ticket.findById(id).select(select).lean();
  if (!ticket) throw new ApiError(404, 'Ticket not found.');
  if (!canViewTicket(user, ticket)) {
    throw new ApiError(403, 'You do not have permission to access this ticket.');
  }
  return ticket;
}

async function findActiveStaff(userId) {
  const staff = await User.findById(userId).select('name role isActive').lean();
  if (!staff || !staff.isActive || !['agent', 'admin'].includes(staff.role)) {
    throw new ApiError(400, 'Ticket can only be assigned to an active support agent or administrator.');
  }
  return staff;
}

function buildListFilter(user, query) {
  const { search, status, priority, category, assignedTo, scope, includeArchived } = query;
  const conditions = [];

  if (user.role === 'user') {
    conditions.push({ isArchived: false, createdBy: user._id });
  } else if (user.role === 'agent') {
    conditions.push({ isArchived: false });
    if (scope === 'assigned') conditions.push({ assignedTo: user._id });
    else if (scope === 'unassigned') conditions.push({ assignedTo: null });
    else if (scope === 'mine') conditions.push({ createdBy: user._id });
    else {
      conditions.push({
        $or: [{ assignedTo: user._id }, { assignedTo: null }, { createdBy: user._id }],
      });
    }
  } else {
    if (includeArchived !== 'true') conditions.push({ isArchived: false });
    if (scope === 'unassigned' || assignedTo === 'unassigned') conditions.push({ assignedTo: null });
    else if (scope === 'assigned') conditions.push({ assignedTo: { $ne: null } });
    else if (assignedTo) conditions.push({ assignedTo: new mongoose.Types.ObjectId(assignedTo) });
  }

  if (status) conditions.push({ status });
  if (priority) conditions.push({ priority });
  if (category) conditions.push({ category });

  if (search) {
    if (/^#?HD-\d*$/i.test(search)) {
      const normalized = search.replace(/^#/, '').toUpperCase();
      conditions.push({ ticketNumber: { $regex: `^${escapeRegex(normalized)}` } });
    } else {
      const safeRegex = new RegExp(escapeRegex(search), 'i');
      conditions.push({
        $or: [{ ticketNumber: safeRegex }, { title: safeRegex }, { description: safeRegex }],
      });
    }
  }

  if (conditions.length === 0) return {};
  return conditions.length === 1 ? conditions[0] : { $and: conditions };
}

export const listTickets = asyncHandler(async (req, res) => {
  const { sortBy, sortOrder, page, limit } = req.validatedQuery;
  const filter = buildListFilter(req.user, req.validatedQuery);

  const sortFieldMap = {
    createdAt: 'createdAt',
    updatedAt: 'updatedAt',
    priority: 'priorityRank',
    status: 'statusRank',
  };
  const primarySort = sortFieldMap[sortBy] || 'createdAt';
  const sortObj = { [primarySort]: sortOrder === 'asc' ? 1 : -1 };
  if (primarySort !== 'createdAt') sortObj.createdAt = -1;

  const [tickets, total] = await Promise.all([
    Ticket.find(filter)
      .select(LIST_PROJECTION)
      .sort(sortObj)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('createdBy', USER_FIELDS)
      .populate('assignedTo', USER_FIELDS)
      .lean(),
    Ticket.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    tickets: tickets.map((t) => formatTicketForRole(t, req.user.role)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  });
});

export const createTicket = asyncHandler(async (req, res) => {
  const { title, description, category, priority } = req.body;
  const ticketNumber = await getNextTicketNumber();

  const ticket = await Ticket.create({
    ticketNumber,
    title,
    description,
    category,
    priority,
    status: 'Open',
    createdBy: req.user._id,
    assignedTo: null,
  });

  await logActivity({
    ticketId: ticket._id,
    performedBy: req.user._id,
    action: 'CREATED',
    details: `Ticket ${ticketNumber} created by ${req.user.name}`,
  });

  const populated = await fetchPopulatedTicket(ticket._id);
  res.status(201).json({
    success: true,
    message: `Ticket ${ticketNumber} created successfully.`,
    ticket: formatTicketForRole(populated, req.user.role),
  });
});

export const getTicketById = asyncHandler(async (req, res) => {
  const ticket = await fetchPopulatedTicket(req.params.id);
  if (!ticket) throw new ApiError(404, 'Ticket not found.');
  if (!canViewTicket(req.user, ticket)) {
    throw new ApiError(403, 'You do not have permission to view this ticket.');
  }

  const activityQuery = { ticketId: ticket._id };
  if (req.user.role === 'user') activityQuery.isInternal = false;

  const activityLogs = await ActivityLog.find(activityQuery)
    .sort({ createdAt: 1 })
    .populate('performedBy', USER_FIELDS)
    .lean();

  res.status(200).json({
    success: true,
    ticket: formatTicketForRole(ticket, req.user.role),
    activityLogs,
  });
});

export const updateTicket = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) throw new ApiError(404, 'Ticket not found.');

  const { role, _id: actorId, name: actorName } = req.user;
  const userId = actorId.toString();
  const isOwner = getIdString(ticket.createdBy) === userId;
  const isAssignee = getIdString(ticket.assignedTo) === userId;
  const updates = req.body;

  if (role === 'user') {
    if (!isOwner || ticket.isArchived) {
      throw new ApiError(403, 'You do not have permission to modify this ticket.');
    }
    if (ticket.status === 'Closed') {
      throw new ApiError(400, 'Closed tickets cannot be edited.');
    }
    const blocked = ['priority', 'status', 'assignedTo', 'isArchived'].filter((f) => f in updates);
    if (blocked.length) {
      throw new ApiError(403, `You do not have permission to update: ${blocked.join(', ')}.`);
    }
  } else if (role === 'agent') {
    if (ticket.isArchived || !isAssignee) {
      throw new ApiError(403, 'You can only edit tickets assigned to you. Accept the ticket first.');
    }
    if ('assignedTo' in updates || 'isArchived' in updates) {
      throw new ApiError(403, 'Only administrators can reassign or archive tickets via edit.');
    }
  }

  const activities = [];
  for (const field of ['title', 'description', 'category']) {
    if (updates[field] !== undefined && updates[field] !== ticket[field]) {
      const oldVal = ticket[field];
      ticket[field] = updates[field];
      activities.push({
        ticketId: ticket._id,
        performedBy: actorId,
        action: 'UPDATED',
        field,
        oldValue: field === 'description' ? 'Previous description' : oldVal,
        newValue: field === 'description' ? 'Updated description' : updates[field],
        details: `${actorName} updated ${field}`,
      });
    }
  }

  if (updates.priority !== undefined && updates.priority !== ticket.priority) {
    const oldVal = ticket.priority;
    ticket.priority = updates.priority;
    ticket.priorityRank = PRIORITY_RANK[updates.priority];
    activities.push({
      ticketId: ticket._id,
      performedBy: actorId,
      action: 'PRIORITY_CHANGED',
      field: 'priority',
      oldValue: oldVal,
      newValue: updates.priority,
      details: `Priority changed from ${oldVal} to ${updates.priority}`,
    });
  }

  if (updates.status !== undefined && updates.status !== ticket.status) {
    const oldStatus = applyStatusTransition(ticket, updates.status);
    activities.push({
      ticketId: ticket._id,
      performedBy: actorId,
      action: 'STATUS_CHANGED',
      field: 'status',
      oldValue: oldStatus,
      newValue: updates.status,
      details: `Status changed from ${oldStatus} to ${updates.status}`,
    });
  }

  if (role === 'admin' && 'assignedTo' in updates) {
    const prevId = getIdString(ticket.assignedTo);
    if (prevId !== updates.assignedTo) {
      if (updates.assignedTo === null) {
        ticket.assignedTo = null;
        activities.push({
          ticketId: ticket._id,
          performedBy: actorId,
          action: 'UNASSIGNED',
          field: 'assignedTo',
          oldValue: prevId,
          details: `${actorName} unassigned the ticket`,
        });
      } else {
        const assignee = await findActiveStaff(updates.assignedTo);
        ticket.assignedTo = assignee._id;
        activities.push({
          ticketId: ticket._id,
          performedBy: actorId,
          action: 'ASSIGNED',
          field: 'assignedTo',
          oldValue: prevId,
          newValue: assignee.name,
          details: `Assigned to ${assignee.name} by ${actorName}`,
        });
      }
    }
  }

  if (role === 'admin' && updates.isArchived !== undefined && updates.isArchived !== ticket.isArchived) {
    ticket.isArchived = updates.isArchived;
    activities.push({
      ticketId: ticket._id,
      performedBy: actorId,
      action: updates.isArchived ? 'ARCHIVED' : 'RESTORED',
      field: 'isArchived',
      oldValue: String(!updates.isArchived),
      newValue: String(updates.isArchived),
      details: updates.isArchived
        ? `Ticket archived by ${actorName}`
        : `Ticket restored from archive by ${actorName}`,
    });
  }

  await ticket.save();
  await logActivitiesBulk(activities);

  const populated = await fetchPopulatedTicket(ticket._id);
  res.status(200).json({
    success: true,
    message: 'Ticket updated successfully.',
    ticket: formatTicketForRole(populated, role),
  });
});

export const assignTicket = asyncHandler(async (req, res) => {
  const { assignedTo } = req.body;
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) throw new ApiError(404, 'Ticket not found.');

  const { role, _id: actorId, name: actorName } = req.user;
  if (ticket.isArchived && role !== 'admin') {
    throw new ApiError(400, 'Archived tickets cannot be reassigned.');
  }

  const currentId = getIdString(ticket.assignedTo);

  if (role === 'agent') {
    const selfId = actorId.toString();
    if (assignedTo !== selfId) {
      throw new ApiError(403, 'Agents can only accept unassigned tickets for themselves.');
    }
    if (currentId && currentId !== selfId) {
      throw new ApiError(403, 'This ticket is already assigned to another agent.');
    }
    if (currentId !== selfId) {
      ticket.assignedTo = actorId;
      await ticket.save();
      await logActivity({
        ticketId: ticket._id,
        performedBy: actorId,
        action: 'ACCEPTED',
        field: 'assignedTo',
        newValue: actorName,
        details: `${actorName} accepted this ticket`,
      });
    }
  } else if (role === 'admin') {
    if (assignedTo === null && currentId) {
      const oldAgent = await User.findById(currentId).select('name').lean();
      ticket.assignedTo = null;
      await ticket.save();
      await logActivity({
        ticketId: ticket._id,
        performedBy: actorId,
        action: 'UNASSIGNED',
        field: 'assignedTo',
        oldValue: oldAgent?.name || currentId,
        details: `${actorName} unassigned ${oldAgent?.name || 'agent'}`,
      });
    } else if (assignedTo !== null && currentId !== assignedTo) {
      const [agent, oldAgent] = await Promise.all([
        findActiveStaff(assignedTo),
        currentId ? User.findById(currentId).select('name').lean() : Promise.resolve(null),
      ]);
      ticket.assignedTo = agent._id;
      await ticket.save();
      await logActivity({
        ticketId: ticket._id,
        performedBy: actorId,
        action: 'ASSIGNED',
        field: 'assignedTo',
        oldValue: oldAgent?.name,
        newValue: agent.name,
        details: `Assigned to ${agent.name} by ${actorName}`,
      });
    }
  } else {
    throw new ApiError(403, 'Only support agents and administrators can assign tickets.');
  }

  const populated = await fetchPopulatedTicket(ticket._id);
  res.status(200).json({
    success: true,
    message: ticket.assignedTo ? `Ticket assigned to ${populated.assignedTo.name}.` : 'Ticket unassigned.',
    ticket: formatTicketForRole(populated, role),
  });
});

export const updateTicketStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) throw new ApiError(404, 'Ticket not found.');

  const { role, _id: actorId, name: actorName } = req.user;
  const userId = actorId.toString();
  const isOwner = getIdString(ticket.createdBy) === userId;
  const isAssignee = getIdString(ticket.assignedTo) === userId;

  if (role === 'user') {
    const allowed = isOwner && !ticket.isArchived && ticket.status === 'Resolved' && ['Closed', 'Open'].includes(status);
    if (!allowed) {
      throw new ApiError(403, 'Only support agents or administrators can change ticket status.');
    }
  } else if (role === 'agent' && (ticket.isArchived || !isAssignee)) {
    throw new ApiError(403, 'Accept this ticket before updating its status.');
  }

  if (ticket.status !== status) {
    const oldStatus = applyStatusTransition(ticket, status);
    await ticket.save();
    await logActivity({
      ticketId: ticket._id,
      performedBy: actorId,
      action: 'STATUS_CHANGED',
      field: 'status',
      oldValue: oldStatus,
      newValue: status,
      details: `${actorName} changed status from ${oldStatus} to ${status}`,
    });
  }

  const populated = await fetchPopulatedTicket(ticket._id);
  res.status(200).json({
    success: true,
    message: `Status updated to ${status}.`,
    ticket: formatTicketForRole(populated, role),
  });
});

export const toggleArchiveTicket = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id);
  if (!ticket) throw new ApiError(404, 'Ticket not found.');

  const nextState = !ticket.isArchived;
  ticket.isArchived = nextState;
  await ticket.save();

  await logActivity({
    ticketId: ticket._id,
    performedBy: req.user._id,
    action: nextState ? 'ARCHIVED' : 'RESTORED',
    field: 'isArchived',
    oldValue: String(!nextState),
    newValue: String(nextState),
    details: `Ticket ${nextState ? 'archived' : 'restored'} by ${req.user.name}`,
  });

  const populated = await fetchPopulatedTicket(ticket._id);
  res.status(200).json({
    success: true,
    message: nextState ? 'Ticket archived.' : 'Ticket restored.',
    ticket: formatTicketForRole(populated, req.user.role),
  });
});

export const deleteTicket = asyncHandler(async (req, res) => {
  const ticket = await Ticket.findById(req.params.id).select('ticketNumber').lean();
  if (!ticket) throw new ApiError(404, 'Ticket not found.');

  await Promise.all([
    Comment.deleteMany({ ticketId: ticket._id }),
    ActivityLog.deleteMany({ ticketId: ticket._id }),
    Ticket.deleteOne({ _id: ticket._id }),
  ]);

  res.status(200).json({
    success: true,
    message: `Ticket ${ticket.ticketNumber} deleted permanently.`,
  });
});

export const getComments = asyncHandler(async (req, res) => {
  const ticket = await findVisibleTicket(req.params.id, req.user, 'createdBy assignedTo isArchived');
  const query = { ticketId: ticket._id };
  if (req.user.role === 'user') query.isInternal = false;

  const comments = await Comment.find(query)
    .sort({ createdAt: 1 })
    .populate('userId', USER_FIELDS)
    .lean();

  res.status(200).json({ success: true, comments });
});

export const addComment = asyncHandler(async (req, res) => {
  const { message, isInternal } = req.body;
  const ticket = await findVisibleTicket(req.params.id, req.user);

  if (isInternal && req.user.role === 'user') {
    throw new ApiError(403, 'Only support staff can add internal notes.');
  }

  const storedInternal = req.user.role === 'user' ? false : Boolean(isInternal);
  const comment = await Comment.create({
    ticketId: ticket._id,
    userId: req.user._id,
    message,
    isInternal: storedInternal,
  });

  const ticketUpdate = {
    $inc: storedInternal ? { internalNoteCount: 1 } : { publicCommentCount: 1 },
    $set: { updatedAt: comment.createdAt },
  };
  if (!storedInternal && ['agent', 'admin'].includes(req.user.role) && !ticket.firstResponseAt) {
    ticketUpdate.$set.firstResponseAt = comment.createdAt;
  }

  await Promise.all([
    Ticket.updateOne({ _id: ticket._id }, ticketUpdate),
    logActivity({
      ticketId: ticket._id,
      performedBy: req.user._id,
      action: storedInternal ? 'INTERNAL_NOTE_ADDED' : 'COMMENT_ADDED',
      details: storedInternal
        ? `${req.user.name} added an internal note`
        : `${req.user.name} replied`,
      isInternal: storedInternal,
    }),
  ]);

  const populatedComment = await Comment.findById(comment._id)
    .populate('userId', USER_FIELDS)
    .lean();

  res.status(201).json({
    success: true,
    message: storedInternal ? 'Internal note added.' : 'Reply posted.',
    comment: populatedComment,
  });
});

export const getTicketActivity = asyncHandler(async (req, res) => {
  const ticket = await findVisibleTicket(req.params.id, req.user, 'createdBy assignedTo isArchived');
  const query = { ticketId: ticket._id };
  if (req.user.role === 'user') query.isInternal = false;

  const activityLogs = await ActivityLog.find(query)
    .sort({ createdAt: 1 })
    .populate('performedBy', USER_FIELDS)
    .lean();

  res.status(200).json({ success: true, activityLogs });
});
