const mongoose = require("mongoose");

const clickSchema = new mongoose.Schema(
  {
    clickedAt: {
      type: Date,
      default: Date.now,
    },
    referrer: {
      type: String,
      default: null,
    },
    userAgent: {
      type: String,
      default: null,
    },
  },
  { _id: false },
);

const urlSchema = new mongoose.Schema(
  {
    originalUrl: {
      type: String,
      required: true,
    },
    shortCode: {
      type: String,
      required: true,
      unique: true,
    },
    clicks: {
      type: Number,
      default: 0,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    analytics: {
      type: [clickSchema],
      default: [],
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Url", urlSchema);
