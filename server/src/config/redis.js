import Redis from 'ioredis';
import dotenv from 'dotenv';

dotenv.config();

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

let redisClient;
let isMockRedis = false;

// Simple In-memory fallback mock for Redis
class MockRedis {
  constructor() {
    this.store = new Map();
    this.geoStore = new Map(); // key -> Map(member -> {lat, lng})
    console.log('🟡 Using In-Memory Mock Redis Fallback');
    isMockRedis = true;
  }

  async get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiry && entry.expiry < Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(key, value, mode, duration, flag) {
    let expiry = null;
    if (mode === 'EX' || mode === 'ex') {
      expiry = Date.now() + duration * 1000;
    } else if (mode === 'PX' || mode === 'px') {
      expiry = Date.now() + duration;
    }

    const nx = flag === 'NX' || duration === 'NX' || mode === 'NX';
    if (nx && this.store.has(key)) {
      const entry = this.store.get(key);
      if (!entry.expiry || entry.expiry > Date.now()) {
        return null; // lock acquisition failed
      }
    }

    this.store.set(key, { value: String(value), expiry });
    return 'OK';
  }

  async del(key) {
    return this.store.delete(key) ? 1 : 0;
  }

  async incr(key) {
    const val = await this.get(key);
    const num = val ? parseInt(val, 10) + 1 : 1;
    await this.set(key, num);
    return num;
  }

  async expire(key, seconds) {
    const entry = this.store.get(key);
    if (!entry) return 0;
    entry.expiry = Date.now() + seconds * 1000;
    return 1;
  }

  async keys(pattern) {
    const regex = new RegExp('^' + pattern.replace(/\*/g, '.*') + '$');
    const matched = [];
    for (const key of this.store.keys()) {
      if (regex.test(key)) {
        matched.push(key);
      }
    }
    return matched;
  }

  async zrem(key, member) {
    if (this.geoStore.has(key)) {
      this.geoStore.get(key).delete(member);
    }
    return 1;
  }

  // Geospatial mocks
  async geoadd(key, longitude, latitude, member) {
    if (!this.geoStore.has(key)) {
      this.geoStore.set(key, new Map());
    }
    this.geoStore.get(key).set(member, {
      lat: parseFloat(latitude),
      lng: parseFloat(longitude),
    });
    return 1;
  }

  async geosearch(key, ...args) {
    // Expected args for GEOSEARCH:
    // 'FROMLONLAT', longitude, latitude, 'BYRADIUS', radius, 'm'/'km', 'WITHDIST', 'WITHCOORDS', 'ASC'
    let lng, lat, radius, unit = 'km';
    const params = [...args];
    
    const fromLonLatIdx = params.indexOf('FROMLONLAT');
    if (fromLonLatIdx !== -1) {
      lng = parseFloat(params[fromLonLatIdx + 1]);
      lat = parseFloat(params[fromLonLatIdx + 2]);
    }

    const byRadiusIdx = params.indexOf('BYRADIUS');
    if (byRadiusIdx !== -1) {
      radius = parseFloat(params[byRadiusIdx + 1]);
      unit = params[byRadiusIdx + 2];
    }

    if (lat === undefined || lng === undefined) {
      // Fallback fallback or check for different signature
      return [];
    }

    const members = this.geoStore.get(key);
    if (!members) return [];

    const results = [];
    const R = 6371; // Earth radius in km

    for (const [member, coords] of members.entries()) {
      const dLat = (coords.lat - lat) * Math.PI / 180;
      const dLng = (coords.lng - lng) * Math.PI / 180;
      const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                Math.cos(lat * Math.PI / 180) * Math.cos(coords.lat * Math.PI / 180) *
                Math.sin(dLng / 2) * Math.sin(dLng / 2);
      const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      let dist = R * c; // in km

      if (unit === 'm') dist *= 1000;

      if (dist <= radius) {
        // Return format matching ioredis: [member, distance]
        results.push([member, String(dist)]);
      }
    }

    // Sort by distance (ASC)
    results.sort((a, b) => parseFloat(a[1]) - parseFloat(b[1]));
    return results;
  }

  // Backwards compatibility for georadius
  async georadius(key, longitude, latitude, radius, unit, ...options) {
    return this.geosearch(key, 'FROMLONLAT', longitude, latitude, 'BYRADIUS', radius, unit, ...options);
  }
}

try {
  redisClient = new Redis(REDIS_URL, {
    maxRetriesPerRequest: 1,
    reconnectOnError: () => false,
    retryStrategy: (times) => {
      if (times > 1) {
        console.warn('🔴 Redis connection failed. Swapping to Mock Redis...');
        isMockRedis = true;
        redisClient = new MockRedis();
        return null; // Stop retrying
      }
      return 50; // Try once
    }
  });

  redisClient.on('connect', () => {
    console.log('🟢 Redis connected successfully');
  });

  redisClient.on('error', (err) => {
    if (!isMockRedis) {
      console.warn(`⚠️ Redis Connection Error: ${err.message}. Swapping to Mock Redis.`);
      isMockRedis = true;
      redisClient = new MockRedis();
    }
  });
} catch (error) {
  console.warn(`⚠️ Redis Connection Exception: ${error.message}. Swapping to Mock Redis.`);
  redisClient = new MockRedis();
}

export { redisClient, isMockRedis };
