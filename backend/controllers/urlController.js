const Url = require("../models/Url");
const mongoose = require("mongoose");
const crypto = require("crypto");
const { redisClient } = require("../config/redis");

// REDIS CACHE KEY
const getCacheKey = (shortCode) => `shorturl:${shortCode}`;

// CREATE SHORT URL
const createShortUrl = async (req, res) => {
  try {
    const { originalUrl, expiresAt, customAlias } = req.body;

    if (!originalUrl) {
      return res.status(400).json({ message: "URL is required" });
    }

    let parsedUrl;

    try {
      parsedUrl = new URL(originalUrl);
    } catch {
      return res.status(400).json({ message: "Invalid URL" });
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      return res.status(400).json({
        message: "Only HTTP and HTTPS URLs are allowed",
      });
    }

    // Validate expiration date
    let expiryDate = null;

    if (expiresAt) {
      expiryDate = new Date(expiresAt);

      if (Number.isNaN(expiryDate.getTime())) {
        return res.status(400).json({
          message: "Invalid expiration date",
        });
      }

      if (expiryDate <= new Date()) {
        return res.status(400).json({
          message: "Expiration date must be in the future",
        });
      }
    }

    // Generate or validate custom alias
    let shortCode;

    if (customAlias) {
      if (
        typeof customAlias !== "string" ||
        !/^[a-zA-Z0-9_-]{3,30}$/.test(customAlias)
      ) {
        return res.status(400).json({
          message:
            "Alias must be 3-30 characters and contain only letters, numbers, hyphens or underscores",
        });
      }

      const existingUrl = await Url.findOne({
        shortCode: customAlias,
      });

      if (existingUrl) {
        return res.status(409).json({
          message: "Custom alias is already taken",
        });
      }

      shortCode = customAlias;
    } else {
      shortCode = crypto.randomBytes(5).toString("hex");
    }

    const newUrl = await Url.create({
      originalUrl,
      shortCode,
      user: req.user.id,
      expiresAt: expiryDate,
    });

    return res.status(201).json({
      message: "Short URL created successfully",
      originalUrl: newUrl.originalUrl,
      shortUrl: `${process.env.BACKEND_URL || "http://localhost:5000"}/${newUrl.shortCode}`,
      expiresAt: newUrl.expiresAt,
    });
  } catch (error) {
    console.error("Create URL error:", error.message);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Short code already exists. Try another alias.",
      });
    }

    return res.status(500).json({ message: "Server error" });
  }
};

// REDIRECT URL WITH REDIS CACHING
const redirectUrl = async (req, res) => {
  try {
    const { shortCode } = req.params;
    const cacheKey = getCacheKey(shortCode);

    console.log("Redirect API called:", shortCode);

    let urlData = null;

    // 1. Check Redis cache
    try {
      const cachedUrl = await redisClient.get(cacheKey);

      if (cachedUrl) {
        urlData = JSON.parse(cachedUrl);
        console.log("Redis Cache HIT:", shortCode);
      } else {
        console.log("Redis Cache MISS:", shortCode);
      }
    } catch (error) {
      console.error("Redis cache read error:", error.message);
    }

    // 2. Cache miss: fetch URL from MongoDB
    if (!urlData) {
      const url = await Url.findOne({ shortCode });

      if (!url) {
        return res.status(404).json({
          message: "Short URL not found",
        });
      }

      urlData = {
        id: url._id.toString(),
        originalUrl: url.originalUrl,
        expiresAt: url.expiresAt,
      };

      // Store URL details in Redis for 10 minutes
      try {
        await redisClient.set(cacheKey, JSON.stringify(urlData), { EX: 600 });

        console.log("URL cached in Redis:", shortCode);
      } catch (error) {
        console.error("Redis cache write error:", error.message);
      }
    }

    // 3. Check expiration
    if (urlData.expiresAt && new Date(urlData.expiresAt) <= new Date()) {
      return res.status(410).json({
        message: "This short URL has expired",
      });
    }

    // 4. Update click count and analytics in MongoDB
    const updateResult = await Url.updateOne(
      { _id: urlData.id },
      {
        $inc: { clicks: 1 },
        $push: {
          analytics: {
            clickedAt: new Date(),
            referrer: req.get("referer") || null,
            userAgent: req.get("user-agent") || null,
          },
        },
      },
    );

    // Handle URL deleted after it was cached
    if (updateResult.matchedCount === 0) {
      try {
        await redisClient.del(cacheKey);
      } catch (error) {
        console.error("Redis cache delete error:", error.message);
      }

      return res.status(404).json({
        message: "Short URL not found",
      });
    }

    // 5. Redirect to original URL
    return res.redirect(urlData.originalUrl);
  } catch (error) {
    console.error("Redirect error:", error.message);

    return res.status(500).json({
      message: "Server error",
    });
  }
};

// GET LOGGED-IN USER'S URLS
const getMyUrls = async (req, res) => {
  try {
    const urls = await Url.find({
      user: req.user.id,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      count: urls.length,
      urls,
    });
  } catch (error) {
    console.error("Get URLs error:", error.message);

    return res.status(500).json({ message: "Server error" });
  }
};

// GET INDIVIDUAL URL ANALYTICS
const getUrlAnalytics = async (req, res) => {
  try {
    const { shortCode } = req.params;

    const url = await Url.findOne({
      shortCode,
      user: req.user.id,
    });

    if (!url) {
      return res.status(404).json({
        message: "URL not found",
      });
    }

    return res.status(200).json({
      shortCode: url.shortCode,
      originalUrl: url.originalUrl,
      totalClicks: url.clicks,
      analytics: url.analytics || [],
    });
  } catch (error) {
    console.error("Analytics error:", error.message);

    return res.status(500).json({ message: "Server error" });
  }
};

// REUSABLE DAILY / WEEKLY / MONTHLY ANALYTICS
const getGroupedAnalytics = async (req, res, format, responseKey, totalKey) => {
  try {
    const { shortCode } = req.params;

    const url = await Url.findOne({
      shortCode,
      user: req.user.id,
    });

    if (!url) {
      return res.status(404).json({ message: "URL not found" });
    }

    const groupedClicks = await Url.aggregate([
      {
        $match: {
          _id: url._id,
        },
      },
      {
        $unwind: "$analytics",
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format,
              date: "$analytics.clickedAt",
              timezone: "Asia/Kolkata",
            },
          },
          clicks: { $sum: 1 },
        },
      },
      {
        $sort: { _id: 1 },
      },
    ]);

    const total = groupedClicks.reduce((sum, item) => sum + item.clicks, 0);

    return res.status(200).json({
      shortCode: url.shortCode,
      [totalKey]: total,
      [responseKey]: groupedClicks,
    });
  } catch (error) {
    console.error(`${responseKey} error:`, error.message);

    return res.status(500).json({ message: "Server error" });
  }
};

// DAILY ANALYTICS
const getDailyAnalytics = async (req, res) => {
  return getGroupedAnalytics(
    req,
    res,
    "%Y-%m-%d",
    "dailyClicks",
    "totalDailyClicks",
  );
};

// WEEKLY ANALYTICS
const getWeeklyAnalytics = async (req, res) => {
  return getGroupedAnalytics(
    req,
    res,
    "%G-W%V",
    "weeklyClicks",
    "totalWeeklyClicks",
  );
};

// MONTHLY ANALYTICS
const getMonthlyAnalytics = async (req, res) => {
  return getGroupedAnalytics(
    req,
    res,
    "%Y-%m",
    "monthlyClicks",
    "totalMonthlyClicks",
  );
};

// TOP-PERFORMING URLS
const getTopPerformingUrls = async (req, res) => {
  try {
    const urls = await Url.find({
      user: req.user.id,
    })
      .sort({ clicks: -1 })
      .limit(5)
      .select("originalUrl shortCode clicks createdAt");

    return res.status(200).json({
      count: urls.length,
      topUrls: urls,
    });
  } catch (error) {
    console.error("Top URLs error:", error.message);

    return res.status(500).json({ message: "Server error" });
  }
};

// DASHBOARD SUMMARY
const getDashboardSummary = async (req, res) => {
  try {
    const userId = new mongoose.Types.ObjectId(req.user.id);

    const today = new Date();

    const startOfToday = new Date(today);
    startOfToday.setHours(0, 0, 0, 0);

    const startOfTomorrow = new Date(startOfToday);
    startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);

    const startOfWeek = new Date(startOfToday);
    const day = startOfWeek.getDay();
    startOfWeek.setDate(startOfWeek.getDate() - (day === 0 ? 6 : day - 1));

    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

    const result = await Url.aggregate([
      {
        $match: {
          user: userId,
        },
      },
      {
        $project: {
          clicks: { $ifNull: ["$clicks", 0] },

          analytics: {
            $ifNull: ["$analytics", []],
          },
        },
      },
      {
        $project: {
          clicks: 1,

          totalAnalytics: {
            $size: "$analytics",
          },

          todayClicks: {
            $size: {
              $filter: {
                input: "$analytics",
                as: "click",
                cond: {
                  $and: [
                    {
                      $gte: ["$$click.clickedAt", startOfToday],
                    },
                    {
                      $lt: ["$$click.clickedAt", startOfTomorrow],
                    },
                  ],
                },
              },
            },
          },

          weeklyClicks: {
            $size: {
              $filter: {
                input: "$analytics",
                as: "click",
                cond: {
                  $gte: ["$$click.clickedAt", startOfWeek],
                },
              },
            },
          },

          monthlyClicks: {
            $size: {
              $filter: {
                input: "$analytics",
                as: "click",
                cond: {
                  $gte: ["$$click.clickedAt", startOfMonth],
                },
              },
            },
          },
        },
      },
      {
        $group: {
          _id: null,
          totalUrls: { $sum: 1 },
          totalClicks: { $sum: "$clicks" },
          todayClicks: { $sum: "$todayClicks" },
          totalWeeklyClicks: { $sum: "$weeklyClicks" },
          totalMonthlyClicks: { $sum: "$monthlyClicks" },
        },
      },
    ]);

    const summary = result[0] || {
      totalUrls: 0,
      totalClicks: 0,
      todayClicks: 0,
      totalWeeklyClicks: 0,
      totalMonthlyClicks: 0,
    };

    return res.status(200).json(summary);
  } catch (error) {
    console.error("Dashboard summary error:", error.message);

    return res.status(500).json({ message: "Server error" });
  }
};

// DELETE URL
const deleteUrl = async (req, res) => {
  try {
    const { shortCode } = req.params;

    // Find and delete only if URL belongs to logged-in user
    const deletedUrl = await Url.findOneAndDelete({
      shortCode,
      user: req.user.id,
    });

    if (!deletedUrl) {
      return res.status(404).json({
        message: "URL not found or you are not authorized to delete it",
      });
    }

    // Invalidate Redis cache
    try {
      await redisClient.del(getCacheKey(shortCode));
      console.log("Redis cache invalidated after deletion:", shortCode);
    } catch (error) {
      console.error("Redis cache delete error:", error.message);
    }

    return res.status(200).json({
      message: "URL deleted successfully",
      deletedUrl: {
        shortCode: deletedUrl.shortCode,
        originalUrl: deletedUrl.originalUrl,
      },
    });
  } catch (error) {
    console.error("Delete URL error:", error.message);

    return res.status(500).json({
      message: "Server error",
    });
  }
};

// UPDATE EXISTING URL
const updateUrl = async (req, res) => {
  try {
    const { shortCode } = req.params;
    const { originalUrl, expiresAt } = req.body;

    // Find URL belonging to logged-in user
    const url = await Url.findOne({
      shortCode,
      user: req.user.id,
    });

    if (!url) {
      return res.status(404).json({
        message: "URL not found",
      });
    }

    // Validate original URL if provided
    if (originalUrl !== undefined) {
      let parsedUrl;

      try {
        parsedUrl = new URL(originalUrl);
      } catch {
        return res.status(400).json({
          message: "Invalid URL",
        });
      }

      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        return res.status(400).json({
          message: "Only HTTP and HTTPS URLs are allowed",
        });
      }

      url.originalUrl = originalUrl;
    }

    // Update expiration date if provided
    if (expiresAt !== undefined) {
      if (expiresAt === null || expiresAt === "") {
        url.expiresAt = null;
      } else {
        const expiryDate = new Date(expiresAt);

        if (Number.isNaN(expiryDate.getTime())) {
          return res.status(400).json({
            message: "Invalid expiration date",
          });
        }

        if (expiryDate <= new Date()) {
          return res.status(400).json({
            message: "Expiration date must be in the future",
          });
        }

        url.expiresAt = expiryDate;
      }
    }

    await url.save();

    // Invalidate Redis cache after update
    try {
      await redisClient.del(getCacheKey(shortCode));
      console.log("Redis cache invalidated after update:", shortCode);
    } catch (error) {
      console.error("Redis cache delete error:", error.message);
    }

    return res.status(200).json({
      message: "URL updated successfully",
      url,
    });
  } catch (error) {
    console.error("Update URL error:", error.message);

    return res.status(500).json({
      message: "Server error",
    });
  }
};

// EXPORT FUNCTIONS
module.exports = {
  createShortUrl,
  redirectUrl,
  getMyUrls,
  getUrlAnalytics,
  getDailyAnalytics,
  getWeeklyAnalytics,
  getMonthlyAnalytics,
  getTopPerformingUrls,
  getDashboardSummary,
  deleteUrl,
  updateUrl,
};
