const publicVisibilityFilter = () => ({
  $or: [
    { visibility: "public" },
    { visibility: { $exists: false } }
  ]
});

const idOf = (value) => String(value?._id || value || "");

const canViewPrivateComplaint = (complaint, user) => {
  if (!user) return false;
  if (user.role === "admin" || idOf(complaint.citizen) === idOf(user._id)) return true;
  if (user.role !== "official") return false;

  return idOf(complaint.assignedOfficial) === idOf(user._id);
};

const populateComplaintPresentation = async (complaint) => {
  await complaint.populate([
    { path: "department", select: "name code" },
    { path: "assignedOfficial", select: "name" },
    { path: "citizen", select: "name" },
    { path: "updates.author", select: "name role" }
  ]);
  return complaint;
};

const presentComplaint = (complaint, { publicView = false } = {}) => {
  const record = typeof complaint.toObject === "function" ? complaint.toObject() : complaint;
  const { citizen, upvotedBy = [], assignedOfficial, updates = [], ...safeComplaint } = record;

  return {
    ...safeComplaint,
    ...(publicView || !citizen ? {} : { citizen: citizen.name ? { name: citizen.name } : undefined }),
    ...(assignedOfficial ? { assignedOfficial: assignedOfficial.name ? { name: assignedOfficial.name } : undefined } : {}),
    updates: updates.map((update) => {
      const author = update.author;
      const role = author && typeof author === "object" ? author.role : undefined;
      const authorName = publicView && role === "citizen"
        ? "Citizen"
        : author && typeof author === "object"
          ? author.name
          : undefined;

      return {
        ...update,
        author: authorName
          ? { name: authorName, ...(role ? { role } : {}) }
          : undefined
      };
    }),
    upvotes: Array.isArray(upvotedBy) ? upvotedBy.length : 0
  };
};

module.exports = {
  canViewPrivateComplaint,
  populateComplaintPresentation,
  presentComplaint,
  publicVisibilityFilter
};
