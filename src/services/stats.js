const mongoose = require('mongoose');
const User = require('../models/User');
const Wing = require('../models/Wing');
const Asset = require('../models/Asset');
const Requisition = require('../models/Requisition');

const OPEN_STATUSES = ['pending', 'assigned', 'in_progress'];
const DONE_STATUSES = ['resolved', 'closed'];
const ALL_STATUSES = ['pending', 'assigned', 'in_progress', 'resolved', 'closed', 'rejected'];
const ALL_PRIORITIES = ['low', 'medium', 'high', 'critical'];

const oid = (value) => new mongoose.Types.ObjectId(String(value));
const round1 = (value) =>
  typeof value === 'number' && Number.isFinite(value) ? Math.round(value * 10) / 10 : 0;

function compact(items) {
  return items.filter((item) => item && Object.keys(item).length > 0);
}

function withScope(scope, extra) {
  const parts = compact([scope, extra]);
  if (!parts.length) return {};
  if (parts.length === 1) return parts[0];
  return { $and: parts };
}

function monthStart(offset = 0) {
  const date = new Date();
  date.setDate(1);
  date.setHours(0, 0, 0, 0);
  date.setMonth(date.getMonth() + offset);
  return date;
}

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(key) {
  const [year, month] = key.split('-');
  return new Date(Number(year), Number(month) - 1, 1).toLocaleString('en-US', {
    month: 'short',
  });
}

function toMap(rows) {
  const map = {};
  rows.forEach((row) => {
    if (row._id !== null && row._id !== undefined) map[String(row._id)] = row.count;
  });
  return map;
}

function fillStatus(rows) {
  const map = toMap(rows);
  const result = {};
  ALL_STATUSES.forEach((status) => {
    result[status] = map[status] || 0;
  });
  return result;
}

function fillPriority(rows) {
  const map = toMap(rows);
  const result = {};
  ALL_PRIORITIES.forEach((priority) => {
    result[priority] = map[priority] || 0;
  });
  return result;
}

function buildTrend(months, createdRows, resolvedRows) {
  const created = toMap(createdRows);
  const resolved = toMap(resolvedRows);
  return months.map((item) => ({
    key: item.key,
    month: monthLabel(item.key),
    created: created[item.key] || 0,
    resolved: resolved[item.key] || 0,
  }));
}

function lastMonthKeys(count) {
  const keys = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const date = monthStart(-i);
    keys.push({ key: monthKey(date), label: monthLabel(monthKey(date)) });
  }
  return keys;
}

async function getDashboardStats(user) {
  const isAdmin = user.role === 'admin';
  const isTechnician = user.role === 'technician';

  const scope = isAdmin
    ? {}
    : isTechnician
      ? { assignedTo: oid(user._id) }
      : { requester: oid(user._id) };

  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const trendStart = monthStart(-5);
  const in60 = new Date(now);
  in60.setDate(in60.getDate() + 60);

  const [
    statusRows,
    priorityRows,
    ticketCategoryRows,
    assetStatusRows,
    assetCategoryRows,
    totalAssets,
    totalEmployees,
    myAssets,
    resolvedToday,
    overdue,
    avgRows,
    warrantyExpiring,
    recentTickets,
    overdueTickets,
    trendCreated,
    trendResolved,
    unassignedPending,
  ] = await Promise.all([
    Requisition.aggregate([
      { $match: scope },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Requisition.aggregate([
      { $match: scope },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]),
    Requisition.aggregate([
      { $match: scope },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
    Asset.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Asset.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
    Asset.countDocuments(),
    User.countDocuments({ isActive: true }),
    Asset.countDocuments({ assignedTo: user._id }),
    Requisition.countDocuments(
      withScope(scope, { resolvedAt: { $gte: startOfToday } })
    ),
    Requisition.countDocuments(
      withScope(scope, { status: { $in: OPEN_STATUSES }, dueDate: { $lt: now } })
    ),
    Requisition.aggregate([
      {
        $match: withScope(scope, {
          status: { $in: DONE_STATUSES },
          resolvedAt: { $ne: null },
        }),
      },
      {
        $project: {
          hours: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3600000] },
        },
      },
      { $group: { _id: null, avgHours: { $avg: '$hours' } } },
    ]),
    Asset.countDocuments({ warrantyExpiry: { $gte: now, $lte: in60 } }),
    Requisition.find(scope)
      .populate([
        { path: 'requester', select: 'name email avatarColor role' },
        { path: 'assignedTo', select: 'name avatarColor' },
        { path: 'wing', select: 'name code color' },
        { path: 'asset', select: 'name assetTag category' },
      ])
      .sort('-createdAt')
      .limit(6),
    Requisition.find(
      withScope(scope, { status: { $in: OPEN_STATUSES }, dueDate: { $lt: now } })
    )
      .populate([
        { path: 'requester', select: 'name email avatarColor' },
        { path: 'wing', select: 'name code color' },
        { path: 'assignedTo', select: 'name avatarColor' },
      ])
      .sort('dueDate')
      .limit(5),
    Requisition.aggregate([
      { $match: withScope(scope, { createdAt: { $gte: trendStart } }) },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
    Requisition.aggregate([
      { $match: withScope(scope, { resolvedAt: { $gte: trendStart } }) },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$resolvedAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
    isTechnician
      ? Requisition.countDocuments({ status: 'pending', assignedTo: null })
      : Promise.resolve(0),
  ]);

  const statusCounts = fillStatus(statusRows);
  const priorityCounts = fillPriority(priorityRows);
  const ticketCategoryCounts = toMap(ticketCategoryRows);
  const assetStatusCounts = toMap(assetStatusRows);
  const assetCategoryCounts = toMap(assetCategoryRows);

  const totalTickets = Object.values(statusCounts).reduce((sum, value) => sum + value, 0);
  const openTickets = OPEN_STATUSES.reduce((sum, status) => sum + statusCounts[status], 0);
  const doneTickets = DONE_STATUSES.reduce((sum, status) => sum + statusCounts[status], 0);

  let wingBreakdown = [];
  let technicianLoad = [];

  if (isAdmin) {
    const [wings, assetRows, openRows, employeeRows] = await Promise.all([
      Wing.find().sort('order name').lean(),
      Asset.aggregate([{ $group: { _id: '$wing', count: { $sum: 1 } } }]),
      Requisition.aggregate([
        { $match: { status: { $in: OPEN_STATUSES } } },
        { $group: { _id: '$wing', count: { $sum: 1 } } },
      ]),
      User.aggregate([
        { $match: { isActive: true } },
        { $group: { _id: '$wing', count: { $sum: 1 } } },
      ]),
    ]);

    const assetMap = toMap(assetRows);
    const openMap = toMap(openRows);
    const employeeMap = toMap(employeeRows);

    wingBreakdown = wings.map((wing) => ({
      _id: wing._id,
      name: wing.name,
      code: wing.code,
      color: wing.color,
      assets: assetMap[String(wing._id)] || 0,
      employees: employeeMap[String(wing._id)] || 0,
      openTickets: openMap[String(wing._id)] || 0,
    }));

    const technicians = await User.find({ role: 'technician', isActive: true })
      .select('name avatarColor')
      .lean();

    if (technicians.length) {
      const loadRows = await Requisition.aggregate([
        { $match: { assignedTo: { $in: technicians.map((tech) => tech._id) } } },
        {
          $group: {
            _id: '$assignedTo',
            total: { $sum: 1 },
            open: { $sum: { $cond: [{ $in: ['$status', OPEN_STATUSES] }, 1, 0] } },
            resolved: { $sum: { $cond: [{ $in: ['$status', DONE_STATUSES] }, 1, 0] } },
          },
        },
      ]);
      const loadMap = {};
      loadRows.forEach((row) => {
        loadMap[String(row._id)] = row;
      });
      technicianLoad = technicians.map((tech) => {
        const row = loadMap[String(tech._id)] || {};
        return {
          _id: tech._id,
          name: tech.name,
          avatarColor: tech.avatarColor,
          total: row.total || 0,
          open: row.open || 0,
          resolved: row.resolved || 0,
        };
      });
    }
  }

  const monthlyTrend = buildTrend(lastMonthKeys(6), trendCreated, trendResolved);

  return {
    role: user.role,
    generatedAt: now.toISOString(),
    kpis: {
      totalAssets,
      totalEmployees,
      myAssets,
      totalTickets,
      openTickets,
      pending: statusCounts.pending,
      assigned: statusCounts.assigned,
      inProgress: statusCounts.in_progress,
      resolved: statusCounts.resolved,
      closed: statusCounts.closed,
      rejected: statusCounts.rejected,
      doneTickets,
      resolvedToday,
      overdue,
      unassignedPending,
      avgResolutionHours: round1(avgRows[0]?.avgHours || 0),
      resolutionRate: totalTickets ? round1((doneTickets / totalTickets) * 100) : 0,
      warrantyExpiring,
    },
    statusCounts,
    priorityCounts,
    ticketCategoryCounts,
    assetStatusCounts,
    assetCategoryCounts,
    monthlyTrend,
    recentTickets,
    overdueTickets,
    wingBreakdown,
    technicianLoad,
  };
}

async function getReportSummary(query = {}) {
  const { wing, from, to } = query;
  const ticketMatch = {};
  const assetMatch = {};

  if (wing && mongoose.isValidObjectId(wing)) {
    ticketMatch.wing = oid(wing);
    assetMatch.wing = oid(wing);
  }

  if (from || to) {
    ticketMatch.createdAt = {};
    if (from) ticketMatch.createdAt.$gte = new Date(from);
    if (to) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      ticketMatch.createdAt.$lte = end;
    }
  }

  const now = new Date();
  const in60 = new Date(now);
  in60.setDate(in60.getDate() + 60);
  const trendStart = monthStart(-5);

  const [
    totalAssets,
    totalEmployees,
    warrantyExpiring,
    assetStatusRows,
    assetCategoryRows,
    assetWingRows,
    ticketStatusRows,
    ticketPriorityRows,
    ticketCategoryRows,
    ticketWingRows,
    openTickets,
    overdue,
    avgRows,
    trendCreated,
    trendResolved,
  ] = await Promise.all([
    Asset.countDocuments(assetMatch),
    User.countDocuments({ isActive: true, ...(assetMatch.wing ? { wing: assetMatch.wing } : {}) }),
    Asset.countDocuments({
      ...assetMatch,
      warrantyExpiry: { $gte: now, $lte: in60 },
    }),
    Asset.aggregate([
      { $match: assetMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Asset.aggregate([
      { $match: assetMatch },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
    Asset.aggregate([
      { $match: assetMatch },
      { $group: { _id: '$wing', count: { $sum: 1 } } },
    ]),
    Requisition.aggregate([
      { $match: ticketMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Requisition.aggregate([
      { $match: ticketMatch },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]),
    Requisition.aggregate([
      { $match: ticketMatch },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
    Requisition.aggregate([
      { $match: ticketMatch },
      { $group: { _id: '$wing', count: { $sum: 1 } } },
    ]),
    Requisition.countDocuments({ ...ticketMatch, status: { $in: OPEN_STATUSES } }),
    Requisition.countDocuments({
      ...ticketMatch,
      status: { $in: OPEN_STATUSES },
      dueDate: { $lt: now },
    }),
    Requisition.aggregate([
      {
        $match: {
          ...ticketMatch,
          status: { $in: DONE_STATUSES },
          resolvedAt: { $ne: null },
        },
      },
      {
        $project: {
          hours: { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3600000] },
        },
      },
      { $group: { _id: null, avgHours: { $avg: '$hours' } } },
    ]),
    Requisition.aggregate([
      {
        $match: {
          ...ticketMatch,
          createdAt: { ...(ticketMatch.createdAt || {}), $gte: trendStart },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
    Requisition.aggregate([
      {
        $match: {
          ...ticketMatch,
          resolvedAt: { $gte: trendStart },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$resolvedAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const ticketStatus = fillStatus(ticketStatusRows);
  const ticketPriority = fillPriority(ticketPriorityRows);
  const totalTickets = Object.values(ticketStatus).reduce((sum, value) => sum + value, 0);
  const doneTickets = DONE_STATUSES.reduce((sum, status) => sum + ticketStatus[status], 0);

  const wings = await Wing.find(wing && mongoose.isValidObjectId(wing) ? { _id: wing } : {})
    .sort('order name')
    .lean();

  const assetWingMap = toMap(assetWingRows);
  const ticketWingMap = toMap(ticketWingRows);
  const employeeRows = await User.aggregate([
    { $match: { isActive: true } },
    { $group: { _id: '$wing', count: { $sum: 1 } } },
  ]);
  const employeeMap = toMap(employeeRows);

  const wingPerformance = wings.map((item) => ({
    _id: item._id,
    name: item.name,
    code: item.code,
    color: item.color,
    assets: assetWingMap[String(item._id)] || 0,
    employees: employeeMap[String(item._id)] || 0,
    tickets: ticketWingMap[String(item._id)] || 0,
  }));

  const technicians = await User.find({ role: 'technician', isActive: true })
    .select('name avatarColor')
    .lean();

  let technicianPerformance = [];
  if (technicians.length) {
    const techRows = await Requisition.aggregate([
      {
        $match: {
          ...ticketMatch,
          assignedTo: { $in: technicians.map((tech) => tech._id) },
        },
      },
      {
        $group: {
          _id: '$assignedTo',
          assigned: { $sum: 1 },
          open: { $sum: { $cond: [{ $in: ['$status', OPEN_STATUSES] }, 1, 0] } },
          resolved: { $sum: { $cond: [{ $in: ['$status', DONE_STATUSES] }, 1, 0] } },
          avgHours: {
            $avg: {
              $cond: [
                {
                  $and: [
                    { $in: ['$status', DONE_STATUSES] },
                    { $ne: ['$resolvedAt', null] },
                  ],
                },
                { $divide: [{ $subtract: ['$resolvedAt', '$createdAt'] }, 3600000] },
                null,
              ],
            },
          },
        },
      },
    ]);
    const techMap = {};
    techRows.forEach((row) => {
      techMap[String(row._id)] = row;
    });
    technicianPerformance = technicians.map((tech) => {
      const row = techMap[String(tech._id)] || {};
      return {
        _id: tech._id,
        name: tech.name,
        avatarColor: tech.avatarColor,
        assigned: row.assigned || 0,
        open: row.open || 0,
        resolved: row.resolved || 0,
        avgHours: round1(row.avgHours || 0),
      };
    });
  }

  return {
    filters: { wing: wing || null, from: from || null, to: to || null },
    generatedAt: now.toISOString(),
    totals: {
      assets: totalAssets,
      employees: totalEmployees,
      tickets: totalTickets,
      openTickets,
      doneTickets,
      overdue,
      warrantyExpiring,
      avgResolutionHours: round1(avgRows[0]?.avgHours || 0),
      resolutionRate: totalTickets ? round1((doneTickets / totalTickets) * 100) : 0,
    },
    ticketStatus,
    ticketPriority,
    ticketCategory: toMap(ticketCategoryRows),
    assetStatus: toMap(assetStatusRows),
    assetCategory: toMap(assetCategoryRows),
    monthlyTrend: buildTrend(lastMonthKeys(6), trendCreated, trendResolved),
    technicianPerformance,
    wingPerformance,
  };
}

module.exports = {
  getDashboardStats,
  getReportSummary,
  OPEN_STATUSES,
  DONE_STATUSES,
  ALL_STATUSES,
  ALL_PRIORITIES,
};
