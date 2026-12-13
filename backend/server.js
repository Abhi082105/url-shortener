const cors = require("cors");
const express = require("express");
const mongoose = require("mongoose");
const dns = require("dns");

require("dotenv").config();

// Fix DNS resolution for local development
if (process.env.NODE_ENV !== "production") {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
}

const { connectRedis } = require("./config/redis");
const { redirectLimiter } = require("./middleware/rateLimitMiddleware");

const app = express();

// CORS configuration
app.use(
  cors({
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);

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

// Root-level short URL redirection
app.get("/:shortCode", redirectLimiter, redirectUrl);

// MongoDB connection
mongoose
  .connect(process.env.MONGO_URI)
  .then(async () => {
    console.log("MongoDB connected");

    try {
      await connectRedis();
    } catch (error) {
      console.error("Redis connection failed:", error.message);
    }

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
  });
