const express = require("express");
const mongoose = require("mongoose");

require("dotenv").config();

const { connectRedis } = require("./config/redis");

const { redirectLimiter } = require("./middleware/rateLimitMiddleware");

const app = express();

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Import routes
const urlRoutes = require("./routes/urlRoutes");
const authRoutes = require("./routes/authRoutes");
const { redirectUrl } = require("./controllers/urlController");

// Authentication routes
app.use("/api/auth", authRoutes);

// URL API routes
app.use("/api/urls", urlRoutes);

// Home route
app.get("/", (req, res) => {
  res.send("URL Shortener API is running");
});

// Root-level short URL redirection with rate limiting
app.get("/:shortCode", redirectLimiter, redirectUrl);

// MongoDB connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log("MongoDB connected");

    // Redis connection
    try {
      await connectRedis();
    } catch (error) {
      console.error("Redis connection failed:", error.message);
    }

    // Start Express server
    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
  });
