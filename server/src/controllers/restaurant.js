import { Restaurant, Category, MenuItem } from '../models/index.js';
import { redisClient, isMockRedis } from '../config/redis.js';

// Get all restaurants with filter and search
export const getRestaurants = async (req, res) => {
  try {
    const { search, cuisine, rating, sort, lat, lng, type } = req.query;

    // Cache Key formulation
    const cacheKey = `restaurants:list:${search || ''}:${cuisine || ''}:${rating || ''}:${sort || ''}:${lat || ''}:${lng || ''}:${type || ''}`;
    
    // Attempt cache read
    if (redisClient) {
      try {
        const cachedData = await redisClient.get(cacheKey);
        if (cachedData) {
          return res.status(200).json({
            success: true,
            fromCache: true,
            restaurants: JSON.parse(cachedData)
          });
        }
      } catch (cacheErr) {
        console.warn('Redis read error during getRestaurants caching:', cacheErr.message);
      }
    }

    const query = { active: true, isActive: true, isDeleted: { $ne: true }, type: type || 'RESTAURANT' };

    if (search) {
      query.name = { $regex: search, $options: 'i' };
    }

    if (cuisine) {
      query.cuisine = { $in: cuisine.split(',') };
    }

    if (rating) {
      query.rating = { $gte: parseFloat(rating) };
    }

    let sortObj = { rating: -1 }; // default sorting: high rating first
    if (sort === 'cost_low') {
      sortObj = { costForTwo: 1 };
    } else if (sort === 'cost_high') {
      sortObj = { costForTwo: -1 };
    } else if (sort === 'delivery_time') {
      sortObj = { deliveryTime: 1 };
    }

    // Geolocation query if lat and lng are provided
    if (lat && lng) {
      query.location = {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(lng), parseFloat(lat)]
          },
          $maxDistance: 10000 // 10 km
        }
      };
    }

    const restaurants = await Restaurant.find(query).sort(sortObj);

    // Save to cache for 2 minutes
    if (redisClient) {
      try {
        await redisClient.set(cacheKey, JSON.stringify(restaurants), 'EX', 120);
      } catch (cacheErr) {
        console.warn('Redis write error during getRestaurants caching:', cacheErr.message);
      }
    }

    res.status(200).json({ success: true, fromCache: false, restaurants });
  } catch (error) {
    console.error('getRestaurants error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to retrieve restaurants' });
  }
};

// Get restaurant details and full menu structure
export const getRestaurantById = async (req, res) => {
  try {
    const { id } = req.params;

    const cacheKey = `restaurant:menu:${id}`;
    if (redisClient) {
      try {
        const cachedData = await redisClient.get(cacheKey);
        if (cachedData) {
          return res.status(200).json({
            success: true,
            fromCache: true,
            ...JSON.parse(cachedData)
          });
        }
      } catch (cacheErr) {
        console.warn('Redis read error during getRestaurantById caching:', cacheErr.message);
      }
    }

    const restaurant = await Restaurant.findById(id);
    if (!restaurant || restaurant.isDeleted || !restaurant.isActive || !restaurant.active) {
      return res.status(404).json({ success: false, message: 'Restaurant is no longer available' });
    }

    const categories = await Category.find({ restaurant: id, active: true });
    const menuItems = await MenuItem.find({ restaurant: id, isAvailable: true });

    // Format menu items grouped by categories
    const menu = categories.map(cat => ({
      category: cat,
      items: menuItems.filter(item => item.category.toString() === cat._id.toString())
    }));

    const responsePayload = { restaurant, menu };

    // Save to cache for 10 minutes
    if (redisClient) {
      try {
        await redisClient.set(cacheKey, JSON.stringify(responsePayload), 'EX', 600);
      } catch (cacheErr) {
        console.warn('Redis write error during getRestaurantById caching:', cacheErr.message);
      }
    }

    res.status(200).json({ success: true, fromCache: false, ...responsePayload });
  } catch (error) {
    console.error('getRestaurantById error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to load restaurant details' });
  }
};

// Clear restaurant lists and specific restaurant cache
const invalidateRestaurantCache = async (restaurantId) => {
  if (!redisClient) return;
  try {
    // Delete specific restaurant menu cache
    await redisClient.del(`restaurant:menu:${restaurantId}`);
    
    // Invalidate list caches (e.g. wildcard scan and delete or simple scan)
    // For simplicity, we can let them naturally expire or clear them if keys matches pattern
    const keys = await redisClient.keys('restaurants:list:*');
    for (const key of keys) {
      await redisClient.del(key);
    }
  } catch (err) {
    console.warn('Error invalidating Redis cache:', err.message);
  }
};

// Add Menu Item
export const addMenuItem = async (req, res) => {
  try {
    const { name, description, price, isVeg, isBestseller, image, categoryId, restaurantId } = req.body;

    const item = await MenuItem.create({
      restaurant: restaurantId,
      category: categoryId,
      name,
      description,
      price,
      isVeg,
      isBestseller,
      image
    });

    await invalidateRestaurantCache(restaurantId);

    res.status(201).json({ success: true, message: 'Menu item created successfully', item });
  } catch (error) {
    console.error('addMenuItem error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to add menu item' });
  }
};

// Edit Menu Item
export const updateMenuItem = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const item = await MenuItem.findByIdAndUpdate(id, updateData, { new: true });
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found' });
    }

    await invalidateRestaurantCache(item.restaurant);

    res.status(200).json({ success: true, message: 'Menu item updated successfully', item });
  } catch (error) {
    console.error('updateMenuItem error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to update menu item' });
  }
};

// Delete Menu Item
export const deleteMenuItem = async (req, res) => {
  try {
    const { id } = req.params;

    const item = await MenuItem.findByIdAndDelete(id);
    if (!item) {
      return res.status(404).json({ success: false, message: 'Menu item not found' });
    }

    await invalidateRestaurantCache(item.restaurant);

    res.status(200).json({ success: true, message: 'Menu item deleted successfully' });
  } catch (error) {
    console.error('deleteMenuItem error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to delete menu item' });
  }
};

// Categories CRUD
export const getCategories = async (req, res) => {
  try {
    const { restaurantId } = req.params;
    const categories = await Category.find({ restaurant: restaurantId });
    res.status(200).json({ success: true, categories });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch categories' });
  }
};

export const createCategory = async (req, res) => {
  try {
    const { name, restaurantId } = req.body;
    const category = await Category.create({ name, restaurant: restaurantId });
    res.status(201).json({ success: true, message: 'Category created successfully', category });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create category' });
  }
};

export const updateRestaurant = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const restaurant = await Restaurant.findById(id);
    if (!restaurant) {
      return res.status(404).json({ success: false, message: 'Restaurant not found' });
    }
    if (restaurant.owner.toString() !== req.user.id && req.user.role !== 'ADMIN') {
      return res.status(403).json({ success: false, message: 'Not authorized to update this restaurant' });
    }

    const updated = await Restaurant.findByIdAndUpdate(id, updateData, { new: true });
    await invalidateRestaurantCache(id);

    res.status(200).json({ success: true, message: 'Restaurant updated successfully', restaurant: updated });
  } catch (error) {
    console.error('updateRestaurant error:', error.message);
    res.status(500).json({ success: false, message: 'Failed to update restaurant' });
  }
};
