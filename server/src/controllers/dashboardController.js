import { Ticket } from '../models/Ticket.js';
import { ActivityLog } from '../models/ActivityLog.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { TICKET_PRIORITIES, TICKET_STATUSES } from '../utils/constants.js';
import { USER_FIELDS, LIST_PROJECTION, buildCountsMap } from '../utils/helpers.js';

function fetchRecentActivity(ticketIds, { publicOnly = false } = {}) {
  if (!ticketIds.length) return Promise.resolve([]);
  const query = { ticketId: { $in: ticketIds } };
  if (publicOnly) query.isInternal = false;

  return ActivityLog.find(query)
    .sort({ createdAt: -1 })
    .limit(8)
    .populate('performedBy', USER_FIELDS)
    .populate('ticketId', 'ticketNumber title')
    .lean();
}

export const getDashboardSummary = asyncHandler(async (req, res) => {
  const { _id: userId, role } = req.user;

  if (role === 'user') {
    const baseMatch = { isArchived: false, createdBy: userId };

    const [facetResult, recentTickets, recentIds] = await Promise.all([
      Ticket.aggregate([
        { $match: baseMatch },
        {
          $facet: {
            byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
            byPriority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
          },
        },
      ]),
      Ticket.find(baseMatch)
        .select(LIST_PROJECTION)
        .sort({ updatedAt: -1 })
        .limit(6)
        .populate('assignedTo', USER_FIELDS)
        .lean(),
      Ticket.find(baseMatch).sort({ updatedAt: -1 }).limit(25).select('_id').lean(),
    ]);

    const facets = facetResult[0] || { byStatus: [], byPriority: [] };
    const statusCounts = buildCountsMap(TICKET_STATUSES, facets.byStatus);
    const priorityCounts = buildCountsMap(TICKET_PRIORITIES, facets.byPriority);
    const recentActivity = await fetchRecentActivity(
      recentIds.map((t) => t._id),
      { publicOnly: true }
    );

    return res.status(200).json({
      success: true,
      role,
      stats: {
        total: Object.values(statusCounts).reduce((a, b) => a + b, 0),
        open: statusCounts.Open,
        inProgress: statusCounts['In Progress'],
        resolved: statusCounts.Resolved,
        closed: statusCounts.Closed,
      },
      byStatus: TICKET_STATUSES.map((name) => ({ name, value: statusCounts[name] })),
      byPriority: TICKET_PRIORITIES.map((name) => ({ name, value: priorityCounts[name] })),
      recentTickets,
      recentActivity,
    });
  }

  const assignedMatch = { isArchived: false, assignedTo: userId };
  const unassignedMatch = { isArchived: false, assignedTo: null };

  const [facetResult, unassignedCount, assignedTickets, unassignedTickets, recentIds] =
    await Promise.all([
      Ticket.aggregate([
        { $match: assignedMatch },
        {
          $facet: {
            byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
            byPriority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
            responseTime: [
              { $match: { firstResponseAt: { $type: 'date' } } },
              {
                $project: {
                  mins: { $divide: [{ $subtract: ['$firstResponseAt', '$createdAt'] }, 60000] },
                },
              },
              { $group: { _id: null, avg: { $avg: '$mins' } } },
            ],
          },
        },
      ]),
      Ticket.countDocuments(unassignedMatch),
      Ticket.find(assignedMatch)
        .select(LIST_PROJECTION)
        .sort({ priorityRank: -1, updatedAt: -1 })
        .limit(8)
        .populate('createdBy', USER_FIELDS)
        .populate('assignedTo', USER_FIELDS)
        .lean(),
      Ticket.find(unassignedMatch)
        .select(LIST_PROJECTION)
        .sort({ priorityRank: -1, createdAt: 1 })
        .limit(8)
        .populate('createdBy', USER_FIELDS)
        .lean(),
      Ticket.find({
        isArchived: false,
        $or: [{ assignedTo: userId }, { assignedTo: null }],
      })
        .sort({ updatedAt: -1 })
        .limit(25)
        .select('_id')
        .lean(),
    ]);

  const facets = facetResult[0] || { byStatus: [], byPriority: [], responseTime: [] };
  const statusCounts = buildCountsMap(TICKET_STATUSES, facets.byStatus);
  const priorityCounts = buildCountsMap(TICKET_PRIORITIES, facets.byPriority);
  const recentActivity = await fetchRecentActivity(recentIds.map((t) => t._id));

  return res.status(200).json({
    success: true,
    role,
    stats: {
      assignedTotal: Object.values(statusCounts).reduce((a, b) => a + b, 0),
      unassigned: unassignedCount,
      open: statusCounts.Open,
      inProgress: statusCounts['In Progress'],
      resolved: statusCounts.Resolved,
      closed: statusCounts.Closed,
      avgFirstResponseMinutes: facets.responseTime[0] ? Math.round(facets.responseTime[0].avg) : null,
    },
    byStatus: TICKET_STATUSES.map((name) => ({ name, value: statusCounts[name] })),
    byPriority: TICKET_PRIORITIES.map((name) => ({ name, value: priorityCounts[name] })),
    assignedTickets,
    unassignedTickets,
    recentActivity,
  });
});
