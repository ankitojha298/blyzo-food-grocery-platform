import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { SystemConfig } from '../models/index.js';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/blyzo';

export const connectDB = async () => {
  try {
    mongoose.connection.on('connected', () => {
      console.log('🟢 MongoDB database connected successfully');
    });

    mongoose.connection.on('error', (err) => {
      console.log(`🔴 MongoDB connection error: ${err.message}`);
    });

    mongoose.connection.on('disconnected', () => {
      console.log('🟡 MongoDB database disconnected');
    });

    await mongoose.connect(MONGODB_URI);

    // Initialize launchDate if not present
    const launchDateDoc = await SystemConfig.findOne({ key: 'launchDate' });
    if (!launchDateDoc) {
      await SystemConfig.create({ key: 'launchDate', value: new Date() });
      console.log('🚀 SystemConfig: launchDate initialized.');
    }

    const codEnabledDoc = await SystemConfig.findOne({ key: 'codEnabled' });
    if (!codEnabledDoc) {
      await SystemConfig.create({ key: 'codEnabled', value: true });
      console.log('🚀 SystemConfig: codEnabled initialized to true.');
    }
  } catch (error) {
    console.log(`🔴 Failed to connect to MongoDB: ${error.message}`);
    process.exit(1);
  }
};
