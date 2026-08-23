import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { User } from './models/index.js';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/blyzo';

async function run() {
  try {
    console.log('Connecting to database...');
    await mongoose.connect(MONGODB_URI);
    console.log('Connected.');

    // 1. Look for existing admin@blyzo.com
    let admin = await User.findOne({ email: 'admin@blyzo.com' });

    if (admin) {
      console.log('Found existing admin@blyzo.com:', admin);
      if (admin.isDeleted || !admin.active) {
        console.log('Admin was soft-deleted or suspended. Restoring...');
        admin.isDeleted = false;
        admin.active = true;
        await admin.save();
        console.log('Admin restored successfully.');
      } else {
        console.log('Admin account is already active.');
      }
    } else {
      console.log('admin@blyzo.com not found. Creating a fresh admin user...');
      const salt = await bcrypt.genSalt(10);
      const defaultPassword = await bcrypt.hash('password123', salt);

      admin = await User.create({
        name: 'System Administrator',
        email: 'admin@blyzo.com',
        password: defaultPassword,
        phone: '9876543210',
        role: 'ADMIN',
        active: true,
        isDeleted: false
      });
      console.log('Fresh admin created:', admin);
    }

    // 2. Also ensure a backup admin2@blyzo.com exists just in case
    let admin2 = await User.findOne({ email: 'admin2@blyzo.com' });
    if (!admin2) {
      console.log('Creating backup admin2@blyzo.com...');
      const salt = await bcrypt.genSalt(10);
      const defaultPassword = await bcrypt.hash('password123', salt);
      admin2 = await User.create({
        name: 'Backup Administrator',
        email: 'admin2@blyzo.com',
        password: defaultPassword,
        phone: '9876543222',
        role: 'ADMIN',
        active: true,
        isDeleted: false
      });
      console.log('Backup admin created:', admin2);
    } else if (admin2.isDeleted || !admin2.active) {
      admin2.isDeleted = false;
      admin2.active = true;
      await admin2.save();
      console.log('Backup admin restored.');
    }

    console.log('Done.');
    process.exit(0);
  } catch (err) {
    console.error('Error running restore script:', err);
    process.exit(1);
  }
}

run();
