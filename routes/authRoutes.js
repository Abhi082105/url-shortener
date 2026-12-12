const express = require("express");
const router = express.Router();

const {
  registerUser,
  loginUser,
  getProfile,
} = require("../controllers/authController");

const protect = require("../middleware/authMiddleware");

const { authLimiter } = require("../middleware/rateLimitMiddleware");

// Authentication routes with rate limiting
router.post("/register", authLimiter, registerUser);
router.post("/login", authLimiter, loginUser);

// Protected route
router.get("/profile", protect, getProfile);

module.exports = router;
