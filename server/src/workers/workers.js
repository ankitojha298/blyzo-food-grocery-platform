import { Worker } from 'bullmq';
import dotenv from 'dotenv';
import { isMockRedis } from '../config/redis.js';
import { registerMockWorker } from '../queues/queue.js';
import { assignBestRider } from '../services/riderAssignment.js';
import { sendMail } from '../config/mail.js';

dotenv.config();

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

const connectionOptions = {
  host: process.env.REDIS_URL ? new URL(REDIS_URL).hostname : 'localhost',
  port: process.env.REDIS_URL ? parseInt(new URL(REDIS_URL).port || '6379', 10) : 6379,
  maxRetriesPerRequest: null,
};

// 1. Rider Assignment Job Handler
const processRiderAssignment = async (job) => {
  const { orderId } = job.data;
  console.log(`👷 Processing background rider assignment for order: ${orderId}`);
  
  const success = await assignBestRider(orderId);
  if (!success) {
    // If no rider found, we can retry assignment in 15 seconds by adding back to queue
    console.warn(`👷 Rider assignment failed for order ${orderId}. Re-queueing job...`);
    throw new Error('Rider assignment failed or none available'); // let BullMQ retry or handle it
  }
};

// 2. Notification Job Handler
const processNotifications = async (job) => {
  const { to, subject, html, text } = job.data;
  console.log(`👷 Processing background notification send to: ${to}`);
  await sendMail({ to, subject, html, text });
};

// Map of jobs and their processors
const workersMap = {
  'rider-assignment': processRiderAssignment,
  'notification-queue': processNotifications
};

export const startWorkers = () => {
  console.log('🔄 Registering Background workers...');

  // Hook handlers to Mock queue dispatcher for development
  registerMockWorker('rider-assignment', processRiderAssignment);
  registerMockWorker('notification-queue', processNotifications);

  if (isMockRedis || process.env.NODE_ENV === 'test') {
    console.log('🟢 In-Memory Mock Worker handlers registered successfully.');
    return;
  }

  // Create real BullMQ Worker instances for production
  try {
    for (const [queueName, processor] of Object.entries(workersMap)) {
      const w = new Worker(queueName, processor, {
        connection: connectionOptions,
        concurrency: 5,
        limiter: {
          max: 10,
          duration: 1000
        }
      });

      w.on('completed', (job) => {
        console.log(`🟢 Job ${job.id} completed successfully in queue ${queueName}`);
      });

      w.on('failed', (job, err) => {
        console.error(`🔴 Job ${job ? job.id : 'unknown'} failed in queue ${queueName}: ${err.message}`);
      });
    }
    console.log('🟢 BullMQ production workers started successfully.');
  } catch (error) {
    console.error('🔴 Failed to start BullMQ workers, running in mock fallback:', error.message);
  }
};
