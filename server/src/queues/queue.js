import { Queue, Worker } from 'bullmq';
import dotenv from 'dotenv';
import { isMockRedis } from '../config/redis.js';

dotenv.config();

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

// Setup connection options for BullMQ
const connectionOptions = {
  host: process.env.REDIS_URL ? new URL(REDIS_URL).hostname : 'localhost',
  port: process.env.REDIS_URL ? parseInt(new URL(REDIS_URL).port || '6379', 10) : 6379,
  maxRetriesPerRequest: null, // Required by BullMQ
};

// In-Memory mock queues for fallback mode
class MockQueue {
  constructor(name) {
    this.name = name;
    this.jobs = [];
    console.log(`🟡 Using Mock Queue: ${name}`);
  }

  async add(jobName, data, options = {}) {
    const jobId = `mock_job_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`;
    const job = { id: jobId, name: jobName, data, opts: options };
    
    // Simulate delay
    const delay = options.delay || 0;
    setTimeout(async () => {
      const worker = mockWorkers.get(this.name);
      if (worker) {
        try {
          await worker(job);
        } catch (error) {
          console.error(`❌ Mock worker failed for job ${jobId} on queue ${this.name}:`, error.message);
        }
      }
    }, delay);

    return job;
  }

  async getJobs() {
    return this.jobs;
  }
}

const activeQueues = new Map();
const mockWorkers = new Map();

// Helper to register mock workers
export const registerMockWorker = (queueName, handler) => {
  mockWorkers.set(queueName, handler);
};

export const getQueue = (name) => {
  if (isMockRedis || process.env.NODE_ENV === 'test') {
    if (!activeQueues.has(name)) {
      activeQueues.set(name, new MockQueue(name));
    }
    return activeQueues.get(name);
  }

  if (!activeQueues.has(name)) {
    try {
      const q = new Queue(name, { connection: connectionOptions });
      activeQueues.set(name, q);
      console.log(`🟢 Created BullMQ Queue: ${name}`);
    } catch (error) {
      console.warn(`⚠️ Failed to create BullMQ Queue ${name}: ${error.message}. Swapping to Mock Queue.`);
      activeQueues.set(name, new MockQueue(name));
    }
  }
  return activeQueues.get(name);
};
