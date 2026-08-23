import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { Restaurant, Category } from '../src/models/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const ensureCategories = async () => {
  const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/blyzo';
  console.log(`🔄 Connecting to MongoDB at ${mongoUri}...`);
  await mongoose.connect(mongoUri);
  console.log('🟢 Connected to database.');

  try {
    const restaurants = await Restaurant.find({});
    console.log(`🔍 Found ${restaurants.length} total restaurants in database.`);

    for (const rest of restaurants) {
      const catCount = await Category.countDocuments({ restaurant: rest._id });
      if (catCount === 0) {
        console.log(`⚠️ Restaurant "${rest.name}" (${rest._id}) has 0 categories. Populating defaults...`);
        
        const defaultCategories = rest.type === 'GROCERY'
          ? [
              { name: 'Fruits & Vegetables' },
              { name: 'Dairy & Eggs' },
              { name: 'Snacks & Beverages' },
              { name: 'Packaged Foods' }
            ]
          : [
              { name: 'Starters' },
              { name: 'Main Course' },
              { name: 'Desserts' },
              { name: 'Beverages' }
            ];

        for (const cat of defaultCategories) {
          await Category.create({
            restaurant: rest._id,
            name: cat.name,
            active: true
          });
        }
        console.log(`✅ Default categories created for "${rest.name}".`);
      } else {
        console.log(`🟢 Restaurant "${rest.name}" already has ${catCount} categories.`);
      }
    }

    console.log('🎉 Verification and repair complete.');
  } catch (error) {
    console.error('❌ Error during category validation:', error.message);
  } finally {
    await mongoose.disconnect();
    console.log('🔌 Disconnected from database.');
  }
};

ensureCategories();
