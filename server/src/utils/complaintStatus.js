const transitions = {
  Submitted: ["Under Review", "Assigned", "Resolved", "Rejected"],
  "Under Review": ["Assigned", "In Progress", "Resolved", "Rejected"],
  Assigned: ["Under Review", "In Progress", "Resolved", "Rejected"],
  "In Progress": ["Resolved", "Rejected"],
  Resolved: [],
  Rejected: []
};

const canTransitionComplaint = (currentStatus, nextStatus) =>
  currentStatus === nextStatus || Boolean(transitions[currentStatus]?.includes(nextStatus));

module.exports = { canTransitionComplaint, transitions };
