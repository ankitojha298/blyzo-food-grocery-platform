import { redisClient, isMockRedis } from '../config/redis.js';

// Simple in-memory fallback store for rate limiting in dev/test
const memoryStore = new Map();

/**
 * Express middleware for API rate limiting.
 * Limits to 100 requests per minute by default per IP.
 */
export const rateLimiter = async (req, res, next) => {
  const ip = req.ip || req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  const key = `ratelimit:${ip}:${req.baseUrl || req.path}`;
  const limit = 100; // Limit requests
  const windowSeconds = 60; // 1 minute window

  if (isMockRedis || !redisClient) {
    // In-memory rate limiting fallback
    const now = Date.now();
    const entry = memoryStore.get(key);

    if (!entry) {
      memoryStore.set(key, { count: 1, resetTime: now + windowSeconds * 1000 });
      res.setHeader('X-RateLimit-Limit', limit);
      res.setHeader('X-RateLimit-Remaining', limit - 1);
      return next();
    }

    if (now > entry.resetTime) {
      entry.count = 1;
      entry.resetTime = now + windowSeconds * 1000;
    } else {
      entry.count += 1;
    }

    res.setHeader('X-RateLimit-Limit', limit);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, limit - entry.count));
    res.setHeader('X-RateLimit-Reset', Math.ceil(entry.resetTime / 1000));

    if (entry.count > limit) {
      return res.status(429).json({
        success: false,
        message: 'Too many requests. Please try again after a minute.'
      });
    }

    return next();
  }

  // Active production Redis rate limiting
  try {
    const current = await redisClient.incr(key);
    if (current === 1) {
      await redisClient.expire(key, windowSeconds);
    }

    const ttl = await redisClient.get(key) ? await redisClient.expire(key, windowSeconds) : windowSeconds; // approximate

    res.setHeader('X-RateLimit-Limit', limit);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, limit - current));

    if (current > limit) {
      return res.status(429).json({
        success: false,
        message: 'Too many requests. Please try again after a minute.'
      });
    }

    next();
  } catch (error) {
    console.error('Rate limiting error, bypassed:', error.message);
    next(); // Bypass on error so we don't break the client
  }
};
