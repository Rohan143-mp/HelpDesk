import { User } from '../models/User.js';
import { Ticket } from '../models/Ticket.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '../utils/constants.js';
import {
  USER_FIELDS,
  LIST_PROJECTION,
  escapeRegex,
  buildCountsMap,
} from '../utils/helpers.js';

function getLast7DaysKeys() {
  const days = [];
  const now = new Date();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now);
    d.setUTCHours(0, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    days.push({
      key: d.toISOString().slice(0, 10),
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
    });
  }
  return days;
}

export const getAdminDashboard = asyncHandler(async (_req, res) => {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setUTCHours(0, 0, 0, 0);
  sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);

  const [
    userFacetResult,
    ticketFacetResult,
    archivedTicketsCount,
    createdTrendAgg,
    resolvedTrendAgg,
    agents,
    unassignedTickets,
    recentActivity,
  ] = await Promise.all([
    User.aggregate([
      {
        $facet: {
          byRole: [{ $group: { _id: '$role', count: { $sum: 1 } } }],
          active: [{ $match: { isActive: true } }, { $count: 'count' }],
        },
      },
    ]),
    Ticket.aggregate([
      { $match: { isArchived: false } },
      {
        $facet: {
          byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
          byPriority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
          byCategory: [{ $group: { _id: '$category', count: { $sum: 1 } } }],
          unassigned: [{ $match: { assignedTo: null } }, { $count: 'count' }],
          responseTime: [
            { $match: { firstResponseAt: { $type: 'date' } } },
            {
              $project: {
                mins: { $divide: [{ $subtract: ['$firstResponseAt', '$createdAt'] }, 60000] },
              },
            },
            { $group: { _id: null, avg: { $avg: '$mins' } } },
          ],
          resolutionTime: [
            { $match: { resolvedAt: { $type: 'date' } } },
            {
              $project: {
                hours: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3600000] },
              },
            },
            { $group: { _id: null, avg: { $avg: '$hours' } } },
          ],
          agentWorkload: [
            { $match: { assignedTo: { $ne: null } } },
            {
              $group: {
                _id: { agentId: '$assignedTo', status: '$status' },
                count: { $sum: 1 },
              },
            },
          ],
        },
      },
    ]),
    Ticket.countDocuments({ isArchived: true }),
    Ticket.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
    ]),
    Ticket.aggregate([
      { $match: { resolvedAt: { $gte: sevenDaysAgo } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$resolvedAt' } }, count: { $sum: 1 } } },
    ]),
    User.find({ role: { $in: ['agent', 'admin'] } }).select(USER_FIELDS).sort({ role: -1, name: 1 }).lean(),
    Ticket.find({ isArchived: false, assignedTo: null })
      .select(LIST_PROJECTION)
      .sort({ priorityRank: -1, createdAt: 1 })
      .limit(6)
      .populate('createdBy', USER_FIELDS)
      .lean(),
    ActivityLog.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('performedBy', USER_FIELDS)
      .populate('ticketId', 'ticketNumber title')
      .lean(),
  ]);

  const userFacets = userFacetResult[0] || { byRole: [], active: [] };
  const roleMap = buildCountsMap(['user', 'agent', 'admin'], userFacets.byRole);

  const tFacets = ticketFacetResult[0] || {
    byStatus: [],
    byPriority: [],
    byCategory: [],
    unassigned: [],
    responseTime: [],
    resolutionTime: [],
    agentWorkload: [],
  };
  const statusMap = buildCountsMap(TICKET_STATUSES, tFacets.byStatus);
  const priorityMap = buildCountsMap(TICKET_PRIORITIES, tFacets.byPriority);
  const categoryMap = buildCountsMap(TICKET_CATEGORIES, tFacets.byCategory);

  const createdTrendMap = Object.fromEntries(createdTrendAgg.map((d) => [d._id, d.count]));
  const resolvedTrendMap = Object.fromEntries(resolvedTrendAgg.map((d) => [d._id, d.count]));

  const workloadMap = new Map();
  for (const item of tFacets.agentWorkload) {
    const id = item._id.agentId.toString();
    if (!workloadMap.has(id)) {
      workloadMap.set(id, { Open: 0, 'In Progress': 0, Resolved: 0, Closed: 0 });
    }
    workloadMap.get(id)[item._id.status] = item.count;
  }

  const agentWorkload = agents.map((agent) => {
    const counts = workloadMap.get(agent._id.toString()) || {
      Open: 0,
      'In Progress': 0,
      Resolved: 0,
      Closed: 0,
    };
    return {
      ...agent,
      open: counts.Open,
      inProgress: counts['In Progress'],
      resolved: counts.Resolved + counts.Closed,
      activeCount: counts.Open + counts['In Progress'],
      total: counts.Open + counts['In Progress'] + counts.Resolved + counts.Closed,
    };
  });

  res.status(200).json({
    success: true,
    stats: {
      totalUsers: roleMap.user + roleMap.agent + roleMap.admin,
      standardUsers: roleMap.user,
      totalAgents: roleMap.agent,
      totalAdmins: roleMap.admin,
      activeUsers: userFacets.active[0]?.count || 0,
      totalTickets: Object.values(statusMap).reduce((a, b) => a + b, 0),
      archivedTickets: archivedTicketsCount,
      openTickets: statusMap.Open,
      inProgressTickets: statusMap['In Progress'],
      resolvedTickets: statusMap.Resolved,
      closedTickets: statusMap.Closed,
      unassignedTickets: tFacets.unassigned[0]?.count || 0,
      avgFirstResponseMinutes: tFacets.responseTime[0] ? Math.round(tFacets.responseTime[0].avg) : null,
      avgResolutionHours: tFacets.resolutionTime[0] ? Number(tFacets.resolutionTime[0].avg.toFixed(1)) : null,
    },
    byStatus: TICKET_STATUSES.map((name) => ({ name, value: statusMap[name] })),
    byPriority: TICKET_PRIORITIES.map((name) => ({ name, value: priorityMap[name] })),
    byCategory: TICKET_CATEGORIES.map((name) => ({ name, value: categoryMap[name] })).filter((item) => item.value > 0),
    trendLast7Days: getLast7DaysKeys().map(({ key, label }) => ({
      date: label,
      created: createdTrendMap[key] || 0,
      resolved: resolvedTrendMap[key] || 0,
    })),
    agentWorkload,
    unassignedTickets,
    recentActivity,
  });
});

export const listAssignableAgents = asyncHandler(async (_req, res) => {
  const agents = await User.find({ role: { $in: ['agent', 'admin'] }, isActive: true })
    .select(USER_FIELDS)
    .sort({ role: 1, name: 1 })
    .lean();

  res.status(200).json({ success: true, agents });
});

export const listUsers = asyncHandler(async (req, res) => {
  const { search, role, isActive, page, limit } = req.validatedQuery;

  const filter = {};
  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive === 'true';
  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: safeRegex }, { email: safeRegex }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).select('-password').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(filter),
  ]);

  let createdMap = new Map();
  let assignedMap = new Map();
  if (users.length > 0) {
    const userIds = users.map((u) => u._id);
    const [createdAgg, assignedAgg] = await Promise.all([
      Ticket.aggregate([{ $match: { createdBy: { $in: userIds } } }, { $group: { _id: '$createdBy', count: { $sum: 1 } } }]),
      Ticket.aggregate([{ $match: { isArchived: false, assignedTo: { $in: userIds } } }, { $group: { _id: '$assignedTo', count: { $sum: 1 } } }]),
    ]);
    createdMap = new Map(createdAgg.map((c) => [c._id.toString(), c.count]));
    assignedMap = new Map(assignedAgg.map((a) => [a._id.toString(), a.count]));
  }

  res.status(200).json({
    success: true,
    users: users.map((u) => ({
      ...u,
      ticketsCreated: createdMap.get(u._id.toString()) || 0,
      ticketsAssigned: assignedMap.get(u._id.toString()) || 0,
    })),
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

export const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, isActive } = req.body;
  const existing = await User.findOne({ email }).select('_id').lean();
  if (existing) throw new ApiError(409, 'An account with this email already exists.');

  const user = await User.create({ name, email, password, role, isActive });
  res.status(201).json({
    success: true,
    message: `${role.charAt(0).toUpperCase() + role.slice(1)} account created for ${user.name}.`,
    user: user.toJSON(),
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  const { name, role, isActive } = req.body;
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found.');

  const isSelf = user._id.toString() === req.user._id.toString();
  if (isSelf && isActive === false) {
    throw new ApiError(400, 'You cannot deactivate your own admin account.');
  }
  if (isSelf && role && role !== 'admin') {
    throw new ApiError(400, 'You cannot remove your own admin privileges.');
  }

  if (user.role === 'admin' && user.isActive && ((role && role !== 'admin') || isActive === false)) {
    const otherActiveAdmins = await User.countDocuments({
      role: 'admin',
      isActive: true,
      _id: { $ne: user._id },
    });
    if (otherActiveAdmins === 0) {
      throw new ApiError(400, 'At least one active admin account must remain.');
    }
  }

  if (name !== undefined) user.name = name;
  if (role !== undefined) user.role = role;
  if (isActive !== undefined) user.isActive = isActive;
  await user.save();

  res.status(200).json({
    success: true,
    message: 'User account updated.',
    user: user.toJSON(),
  });
});
