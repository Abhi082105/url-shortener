const express = require("express");
const router = express.Router();

// Import URL controllers
const {
  createShortUrl,
  redirectUrl,
  getMyUrls,
  getUrlAnalytics,
  getDailyAnalytics,
  getTopPerformingUrls,
  getWeeklyAnalytics,
  getMonthlyAnalytics,
  getDashboardSummary,
  deleteUrl,
  updateUrl,
} = require("../controllers/urlController");

// Import authentication middleware
const protect = require("../middleware/authMiddleware");

// Import rate limiters
const {
  urlCreationLimiter,
  analyticsLimiter,
  redirectLimiter,
} = require("../middleware/rateLimitMiddleware");

// Create short URL
router.post("/shorten", protect, urlCreationLimiter, createShortUrl);

// Get user's URLs
router.get("/my-urls", protect, getMyUrls);

// Get top-performing URLs
router.get("/top-performing", protect, analyticsLimiter, getTopPerformingUrls);

// Dashboard summary
router.get(
  "/dashboard-summary",
  protect,
  analyticsLimiter,
  getDashboardSummary,
);

// Monthly analytics
router.get(
  "/:shortCode/monthly-analytics",
  protect,
  analyticsLimiter,
  getMonthlyAnalytics,
);

// Weekly analytics
router.get(
  "/:shortCode/weekly-analytics",
  protect,
  analyticsLimiter,
  getWeeklyAnalytics,
);

// General URL analytics
router.get("/:shortCode/analytics", protect, analyticsLimiter, getUrlAnalytics);

// Daily analytics
router.get(
  "/:shortCode/daily-analytics",
  protect,
  analyticsLimiter,
  getDailyAnalytics,
);

// Delete URL
router.delete("/:shortCode", protect, deleteUrl);

// Update URL
router.patch("/:shortCode", protect, updateUrl);

// Redirect using short code
router.get("/:shortCode", redirectLimiter, redirectUrl);

module.exports = router;
