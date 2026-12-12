const { redisClient } = require("../config/redis");

const createRateLimiter = ({ limit, windowSeconds, keyPrefix }) => {
  return async (req, res, next) => {
    try {
      const ip = req.ip;
      const key = `${keyPrefix}:${ip}`;

      // Atomically increment request count and set expiry
      const requests = await redisClient.eval(
        `local current = redis.call('INCR', KEYS[1])
         if current == 1 then
           redis.call('EXPIRE', KEYS[1], ARGV[1])
         end
         return current`,
        {
          keys: [key],
          arguments: [String(windowSeconds)],
        },
      );

      const remaining = Math.max(0, limit - requests);
      const ttl = await redisClient.ttl(key);

      res.setHeader("RateLimit-Limit", limit);
      res.setHeader("RateLimit-Remaining", remaining);
      res.setHeader("RateLimit-Reset", ttl);

      if (requests > limit) {
        res.setHeader("Retry-After", ttl);

        return res.status(429).json({
          message: "Too many requests. Please try again later.",
          retryAfter: ttl,
        });
      }

      next();
    } catch (error) {
      console.error("Rate limiter error:", error.message);

      // Allow requests if Redis is unavailable
      next();
    }
  };
};

// Separate rate limit configurations
const authLimiter = createRateLimiter({
  limit: 5,
  windowSeconds: 60,
  keyPrefix: "auth-limit",
});

const urlCreationLimiter = createRateLimiter({
  limit: 20,
  windowSeconds: 60,
  keyPrefix: "url-create-limit",
});

const analyticsLimiter = createRateLimiter({
  limit: 30,
  windowSeconds: 60,
  keyPrefix: "analytics-limit",
});

const redirectLimiter = createRateLimiter({
  limit: 100,
  windowSeconds: 60,
  keyPrefix: "redirect-limit",
});

module.exports = {
  authLimiter,
  urlCreationLimiter,
  analyticsLimiter,
  redirectLimiter,
};
