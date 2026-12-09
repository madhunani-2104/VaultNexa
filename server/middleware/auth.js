const User = require("../models/User");

async function requireAuth(req, res, next) {
  try {
    if (!req.session || !req.session.userId) {
      return res.status(401).json({ error: "Authentication required" });
    }

    const user = await User.findById(req.session.userId)
      .select("_id name email role createdAt")
      .lean();

    if (!user) {
      return res.status(401).json({ error: "Session is invalid" });
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  requireAuth,
};
