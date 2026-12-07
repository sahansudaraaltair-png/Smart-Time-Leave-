const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { query } = require("../db");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

// POST /api/auth/login   body: { email, password }
router.post("/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || !email.trim() || typeof password !== "string" || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }
  try {
    const rows = await query(
      `SELECT u.UserId, u.FullName, u.Email, u.PasswordHash, r.RoleName
         FROM Users u JOIN Roles r ON r.RoleId = u.RoleId
        WHERE u.Email = @email AND u.IsActive = 1`,
      { email }
    );
    const user = rows[0];
    // Same message for "no such user" and "wrong password" so attackers learn nothing.
    const ok = user && (await bcrypt.compare(password, user.PasswordHash));
    if (!ok) return res.status(401).json({ error: "Invalid email or password" });

    const token = jwt.sign(
      { sub: user.UserId, role: user.RoleName, name: user.FullName },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || "8h" }
    );
    res.json({ token, user: { id: user.UserId, name: user.FullName, email: user.Email, role: user.RoleName } });
  } catch (err) {
    console.error("Login error:", err.message);
    res.status(500).json({ error: "Something went wrong. Try again." });
  }
});

// GET /api/auth/me -> who am I? (the frontend uses this to check a saved token)
router.get("/me", authenticate, (req, res) => res.json({ user: req.user }));

module.exports = router;
