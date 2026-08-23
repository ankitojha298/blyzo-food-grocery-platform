import mongoose from 'mongoose';

const { Schema, model } = mongoose;

// ==========================================
// 1. User Schema
// ==========================================
const userSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, index: true },
  password: { type: String, required: true },
  phone: { type: String, required: true },
  role: {
    type: String,
    enum: ['CUSTOMER', 'RESTAURANT', 'DELIVERY_PARTNER', 'ADMIN'],
    default: 'CUSTOMER'
  },
  active: { type: Boolean, default: true },
  refreshToken: { type: String, default: null },
  isDeleted: { type: Boolean, default: false, index: true },
  deletedAt: { type: Date, default: null },
  deletedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  deletionReason: { type: String, default: '' }
}, { timestamps: true });

// ==========================================
// 2. Address Schema
// ==========================================
const addressSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  label: { type: String, enum: ['Home', 'Work', 'Other'], default: 'Home' },
  streetAddress: { type: String, required: true },
  city: { type: String, required: true },
  state: { type: String, required: true },
  pincode: { type: String, required: true },
  coordinates: {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true }
  },
  isDefault: { type: Boolean, default: false }
}, { timestamps: true });

// ==========================================
// 3. Restaurant Schema
// ==========================================
const restaurantSchema = new Schema({
  name: { type: String, required: true },
  owner: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  cuisine: [{ type: String }],
  rating: { type: Number, default: 4.0 },
  numRatings: { type: Number, default: 0 },
  deliveryTime: { type: Number, default: 30 }, // in minutes
  distance: { type: Number, default: 2.5 }, // in km
  costForTwo: { type: Number, required: true },
  logo: { type: String, default: '' },
  coverImage: { type: String, default: '' },
  address: { type: String, required: true },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true } // [longitude, latitude]
  },
  active: { type: Boolean, default: false },
  approvalStatus: {
    type: String,
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
    default: 'PENDING',
    index: true
  },
  isActive: { type: Boolean, default: false },
  rejectionReason: { type: String, default: null },
  approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  approvedAt: { type: Date, default: null },
  offers: [{ type: String }],
  isDeleted: { type: Boolean, default: false, index: true },
  deletedAt: { type: Date, default: null },
  deletedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  deletionReason: { type: String, default: '' },
  type: { type: String, enum: ['RESTAURANT', 'GROCERY'], default: 'RESTAURANT', index: true }
}, { timestamps: true });

restaurantSchema.index({ location: '2dsphere' });

// ==========================================
// 4. Category Schema
// ==========================================
const categorySchema = new Schema({
  name: { type: String, required: true },
  restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
  active: { type: Boolean, default: true }
}, { timestamps: true });

// ==========================================
// 5. MenuItem Schema
// ==========================================
const menuItemSchema = new Schema({
  restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
  category: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
  name: { type: String, required: true },
  description: { type: String, default: '' },
  price: { type: Number, required: true },
  isVeg: { type: Boolean, default: true },
  isAvailable: { type: Boolean, default: true },
  isBestseller: { type: Boolean, default: false },
  rating: { type: Number, default: 4.5 },
  image: { type: String, default: '' }
}, { timestamps: true });

// ==========================================
// 6. Payment Schema
// ==========================================
const paymentSchema = new Schema({
  orderId: { type: String, required: true, unique: true, index: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'INR' },
  razorpayOrderId: { type: String, index: true },
  razorpayPaymentId: { type: String, index: true },
  razorpaySignature: { type: String },
  status: {
    type: String,
    enum: ['CREATED', 'PENDING', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'CANCELLED', 'REFUNDED', 'SUCCESS'],
    default: 'CREATED'
  },
  method: {
    type: String,
    enum: ['UPI', 'CARD', 'NETBANKING', 'WALLET', 'COD', 'UNKNOWN'],
    default: 'UNKNOWN'
  },
  idempotencyKey: { type: String, unique: true, index: true },
  verifiedAt: { type: Date, default: null }
}, { timestamps: true });

// ==========================================
// 7. DeliveryPartner Schema
// ==========================================
const deliveryPartnerSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true, index: true },
  status: {
    type: String,
    enum: ['ONLINE', 'OFFLINE', 'ON_DELIVERY'],
    default: 'OFFLINE'
  },
  vehicleInfo: {
    type: { type: String, default: 'Bike' },
    plateNumber: { type: String, default: '' }
  },
  averageRating: { type: Number, default: 5.0 },
  totalEarnings: { type: Number, default: 0 },
  activeOrder: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
  approvalStatus: {
    type: String,
    enum: ['PENDING', 'APPROVED', 'REJECTED'],
    default: 'PENDING',
    index: true
  },
  isActive: { type: Boolean, default: false },
  rejectionReason: { type: String, default: null },
  approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  approvedAt: { type: Date, default: null },
  isDeleted: { type: Boolean, default: false, index: true },
  deletedAt: { type: Date, default: null },
  deletedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  deletionReason: { type: String, default: '' }
}, { timestamps: true });

// ==========================================
// 8. RiderLocation Schema
// ==========================================
const riderLocationSchema = new Schema({
  rider: { type: Schema.Types.ObjectId, ref: 'DeliveryPartner', required: true, unique: true, index: true },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], required: true } // [longitude, latitude]
  }
}, { timestamps: true });

riderLocationSchema.index({ location: '2dsphere' });

// ==========================================
// 9. Order Schema
// ==========================================
const orderSchema = new Schema({
  orderId: { type: String, required: true, unique: true, index: true },
  customer: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
  items: [{
    menuItem: { type: Schema.Types.ObjectId, ref: 'MenuItem', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true },
    isVeg: { type: Boolean, default: true }
  }],
  subtotal: { type: Number, required: true },
  deliveryFee: { type: Number, default: 0 },
  tax: { type: Number, default: 0 },
  discount: { type: Number, default: 0 },
  total: { type: Number, required: true },
  couponCode: { type: String, default: null },
  status: {
    type: String,
    enum: [
      'PLACED',
      'CONFIRMED',
      'PREPARING',
      'READY_FOR_PICKUP',
      'RIDER_ASSIGNED',
      'PICKED_UP',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'CANCELLED',
      'PAYMENT_FAILED',
      'RESTAURANT_REJECTED',
      'DELIVERY_FAILED'
    ],
    default: 'PLACED',
    index: true
  },
  deliveryInstructions: { type: String, default: '' },
  deliveryAddress: {
    streetAddress: { type: String, required: true },
    city: { type: String, required: true },
    coordinates: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true }
    }
  },
  payment: { type: Schema.Types.ObjectId, ref: 'Payment', index: true },
  assignedRider: { type: Schema.Types.ObjectId, ref: 'DeliveryPartner', default: null, index: true },
  eta: { type: Number, default: null }, // estimated time in minutes
  riderCoordinates: {
    lat: { type: Number },
    lng: { type: Number }
  }
}, { timestamps: true });

// ==========================================
// 10. Review Schema
// ==========================================
const reviewSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
  type: { type: String, enum: ['RESTAURANT', 'MENU_ITEM', 'DELIVERY_PARTNER'], required: true },
  referenceId: { type: Schema.Types.ObjectId, required: true, index: true },
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, default: '' }
}, { timestamps: true });

// ==========================================
// 11. Coupon Schema
// ==========================================
const couponSchema = new Schema({
  code: { type: String, required: true, unique: true, index: true },
  discountType: { type: String, enum: ['PERCENTAGE', 'FLAT'], default: 'PERCENTAGE' },
  discountValue: { type: Number, required: true },
  maxDiscount: { type: Number, default: null },
  minOrderValue: { type: Number, default: 0 },
  expiryDate: { type: Date, required: true },
  active: { type: Boolean, default: true },
  usageCount: { type: Number, default: 0 }
}, { timestamps: true });

// ==========================================
// 12. Notification Schema
// ==========================================
const notificationSchema = new Schema({
  recipient: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  recipientRole: {
    type: String,
    enum: ['CUSTOMER', 'RESTAURANT_OWNER', 'DELIVERY_PARTNER', 'ADMIN'],
    required: true
  },
  type: { type: String, required: true },
  title: { type: String, required: true },
  message: { type: String, required: true },
  orderId: { type: Schema.Types.ObjectId, ref: 'Order', default: null },
  isRead: { type: Boolean, default: false }
}, { timestamps: true });

// ==========================================
// 13. RestaurantRiderAssociation Schema
// ==========================================
const restaurantRiderAssociationSchema = new Schema({
  restaurant: { type: Schema.Types.ObjectId, ref: 'Restaurant', required: true, index: true },
  rider: { type: Schema.Types.ObjectId, ref: 'DeliveryPartner', required: true, index: true },
  status: {
    type: String,
    enum: ['PENDING', 'APPROVED', 'REJECTED', 'REMOVED'],
    default: 'PENDING',
    index: true
  },
  requestedBy: {
    type: String,
    enum: ['RESTAURANT', 'RIDER'],
    required: true
  },
  approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
  approvedAt: { type: Date, default: null }
}, { timestamps: true });

// ==========================================
// 14. AdminActionLog Schema
// ==========================================
const adminActionLogSchema = new Schema({
  adminId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  action: { type: String, required: true },
  entityType: { type: String, required: true },
  entityId: { type: Schema.Types.ObjectId, required: true },
  reason: { type: String, default: '' }
}, { timestamps: true });

// ==========================================
// 15. SystemConfig Schema
// ==========================================
const systemConfigSchema = new Schema({
  key: { type: String, required: true, unique: true, index: true },
  value: { type: Schema.Types.Mixed, required: true }
}, { timestamps: true });

// Compile and export Mongoose models
export const User = model('User', userSchema);
export const Address = model('Address', addressSchema);
export const Restaurant = model('Restaurant', restaurantSchema);
export const Category = model('Category', categorySchema);
export const MenuItem = model('MenuItem', menuItemSchema);
export const Payment = model('Payment', paymentSchema);
export const DeliveryPartner = model('DeliveryPartner', deliveryPartnerSchema);
export const RiderLocation = model('RiderLocation', riderLocationSchema);
export const Order = model('Order', orderSchema);
export const Review = model('Review', reviewSchema);
export const Coupon = model('Coupon', couponSchema);
export const Notification = model('Notification', notificationSchema);
export const RestaurantRiderAssociation = model('RestaurantRiderAssociation', restaurantRiderAssociationSchema);
export const AdminActionLog = model('AdminActionLog', adminActionLogSchema);
export const SystemConfig = model('SystemConfig', systemConfigSchema);

// ==========================================
// 16. Sponsor Schema
// ==========================================
const sponsorSchema = new Schema({
  name: { type: String, required: true, unique: true, index: true },
  logo: { type: String, required: true },
  website: { type: String },
  description: { type: String },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE', index: true }
}, { timestamps: true });

// ==========================================
// 17. Banner Schema
// ==========================================
const bannerSchema = new Schema({
  title: { type: String, required: true },
  description: { type: String },
  sponsorId: { type: Schema.Types.ObjectId, ref: 'Sponsor', required: true, index: true },
  desktopImage: { type: String, required: true },
  mobileImage: { type: String },
  ctaText: { type: String, default: 'Order Now' },
  ctaUrl: { type: String, default: '/restaurants' },
  placement: { type: String, enum: ['HOME_HERO', 'HOME_MIDDLE', 'HOME_BOTTOM', 'FOOD_HOME', 'GROCERY_HOME', 'LOGIN_PAGE', 'SIGNUP_PAGE'], required: true, index: true },
  priority: { type: Number, default: 0, index: true },
  startDate: { type: Date, required: true, index: true },
  endDate: { type: Date, required: true, index: true },
  status: { type: String, enum: ['DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'EXPIRED'], default: 'DRAFT', index: true },
  isActive: { type: Boolean, default: true, index: true },
  impressions: { type: Number, default: 0 },
  clicks: { type: Number, default: 0 },
  createdBy: { type: Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

bannerSchema.index({ placement: 1, isActive: 1, startDate: 1, endDate: 1, priority: -1 });

export const Sponsor = model('Sponsor', sponsorSchema);
export const Banner = model('Banner', bannerSchema);
