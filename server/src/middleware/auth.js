const jwt = require("jsonwebtoken");

// 1) authenticate: "Who are you?" Reads the token from the
//    "Authorization: Bearer <token>" header and checks it is genuine.
function authenticate(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Login required" });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.sub, role: payload.role, name: payload.name };
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

// 2) requireRole: "Are you allowed?" Use after authenticate.
//    router.get("/x", authenticate, requireRole("HR", "Payroll"), handler)
// This compares the role signed into the token. Endpoints that require current access recheck the account in SQL Server.
function requireRole(...allowed) {
  return (req, res, next) => {
    if (!req.user || !allowed.includes(req.user.role)) {
      return res.status(403).json({ error: "You do not have access to this" });
    }
    next();
  };
}

module.exports = { authenticate, requireRole };
