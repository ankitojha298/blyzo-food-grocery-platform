import { User, DeliveryPartner, Restaurant, Category } from '../models/index.js';
import { hashPassword, comparePassword, generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/auth.js';

export const register = async (req, res) => {
  try {
    const { name, email, password, phone, role, vehicleType, plateNumber, restaurantName, restaurantAddress, costForTwo } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'User with this email already exists' });
    }

    const hashedPassword = await hashPassword(password);

    // Create the User record
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      phone,
      role: role || 'CUSTOMER'
    });

    // Handle role specific creation
    if (user.role === 'DELIVERY_PARTNER') {
      await DeliveryPartner.create({
        user: user._id,
        status: 'OFFLINE',
        vehicleInfo: {
          type: vehicleType || 'Bike',
          plateNumber: plateNumber || ''
        },
        approvalStatus: 'PENDING',
        isActive: false
      });
    } else if (user.role === 'RESTAURANT') {
      if (!restaurantName || !restaurantAddress) {
        // Cleanup created user
        await User.findByIdAndDelete(user._id);
        return res.status(400).json({
          success: false,
          message: 'Restaurant registration requires: restaurantName and restaurantAddress'
        });
      }
      
      const cuisineArray = req.body.cuisine ? (Array.isArray(req.body.cuisine) ? req.body.cuisine : req.body.cuisine.split(',').map(c => c.trim())) : ['North Indian'];

      const restDoc = await Restaurant.create({
        name: restaurantName,
        owner: user._id,
        address: restaurantAddress,
        costForTwo: req.body.costForTwo || 250,
        cuisine: cuisineArray,
        logo: req.body.logo || '',
        coverImage: req.body.coverImage || '',
        active: false,
        isActive: false,
        approvalStatus: 'PENDING',
        type: req.body.type || 'RESTAURANT',
        location: {
          type: 'Point',
          coordinates: [77.5946, 12.9716]
        }
      });

      const defaultCategories = (req.body.type || 'RESTAURANT') === 'GROCERY'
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
          restaurant: restDoc._id,
          name: cat.name,
          active: true
        });
      }
    }

    // Generate tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    user.refreshToken = refreshToken;
    await user.save();

    // Respond (exclude password)
    const userResponse = {
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role
    };

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      accessToken,
      refreshToken,
      user: userResponse
    });
  } catch (error) {
    console.error('Registration error:', error.message);
    res.status(500).json({ success: false, message: 'Registration failed. Try again.' });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    if (user.isDeleted) {
      return res.status(403).json({ success: false, message: 'Your account has been deleted.' });
    }

    if (user.active === false) {
      return res.status(403).json({ success: false, message: 'Your account has been suspended.' });
    }

    const isMatch = await comparePassword(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    // Check approval status for RESTAURANT role
    if (user.role === 'RESTAURANT') {
      const rest = await Restaurant.findOne({ owner: user._id });
      if (rest) {
        if (rest.isDeleted) {
          return res.status(403).json({ success: false, message: 'Your business has been deleted by an administrator.' });
        }
        if (rest.approvalStatus === 'PENDING') {
          return res.status(403).json({ success: false, message: 'Your restaurant application is pending approval.' });
        }
        if (rest.approvalStatus === 'REJECTED') {
          return res.status(403).json({ success: false, message: `Your restaurant application was rejected. Reason: ${rest.rejectionReason || 'No reason provided'}` });
        }
      }
    }

    // Check approval status for DELIVERY_PARTNER role
    if (user.role === 'DELIVERY_PARTNER') {
      const partner = await DeliveryPartner.findOne({ user: user._id });
      if (partner) {
        if (partner.isDeleted) {
          return res.status(403).json({ success: false, message: 'Your rider account has been deleted by an administrator.' });
        }
        if (partner.approvalStatus === 'PENDING') {
          return res.status(403).json({ success: false, message: 'Your delivery partner application is pending approval.' });
        }
        if (partner.approvalStatus === 'REJECTED') {
          return res.status(403).json({ success: false, message: `Your delivery partner application was rejected. Reason: ${partner.rejectionReason || 'No reason provided'}` });
        }
      }
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    user.refreshToken = refreshToken;
    await user.save();

    const userResponse = {
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role
    };

    res.status(200).json({
      success: true,
      message: 'Login successful',
      accessToken,
      refreshToken,
      user: userResponse
    });
  } catch (error) {
    console.error('Login error:', error.message);
    res.status(500).json({ success: false, message: 'Login failed. Try again.' });
  }
};

export const refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return res.status(400).json({ success: false, message: 'Refresh token is required' });
    }

    const decoded = verifyRefreshToken(refreshToken);
    if (!decoded) {
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
    }

    const user = await User.findById(decoded.id);
    if (!user || user.refreshToken !== refreshToken) {
      return res.status(401).json({ success: false, message: 'Invalid token mapping' });
    }

    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken(user);

    user.refreshToken = newRefreshToken;
    await user.save();

    res.status(200).json({
      success: true,
      accessToken: newAccessToken,
      refreshToken: newRefreshToken
    });
  } catch (error) {
    console.error('Token refresh error:', error.message);
    res.status(500).json({ success: false, message: 'Token refresh failed' });
  }
};

export const logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken) {
      const user = await User.findOne({ refreshToken });
      if (user) {
        user.refreshToken = null;
        await user.save();
      }
    }

    res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.error('Logout error:', error.message);
    res.status(500).json({ success: false, message: 'Logout failed' });
  }
};

export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password -refreshToken');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    let extraDetails = {};
    if (user.role === 'RESTAURANT') {
      extraDetails.restaurant = await Restaurant.findOne({ owner: user._id });
    } else if (user.role === 'DELIVERY_PARTNER') {
      extraDetails.rider = await DeliveryPartner.findOne({ user: user._id });
    }

    res.status(200).json({
      success: true,
      user,
      ...extraDetails
    });
  } catch (error) {
    console.error('getMe error:', error.message);
    res.status(500).json({ success: false, message: 'Fetch profile details failed' });
  }
};
