const SLA_HOURS = {
  critical: 4,
  high: 24,
  medium: 72,
  low: 120,
};

function dueDateFor(priority = 'medium', from = new Date()) {
  const date = new Date(from);
  date.setHours(date.getHours() + (SLA_HOURS[priority] || SLA_HOURS.medium));
  return date;
}

module.exports = { SLA_HOURS, dueDateFor };
