import { createSlice } from '@reduxjs/toolkit';

const loadCartFromStorage = () => {
  try {
    const serializedCart = localStorage.getItem('blyzo_cart');
    if (serializedCart === null) return undefined;
    return JSON.parse(serializedCart);
  } catch (err) {
    return undefined;
  }
};

const saveCartToStorage = (state) => {
  try {
    localStorage.setItem('blyzo_cart', JSON.stringify(state));
  } catch (err) {
    // Ignore write errors
  }
};

const persistedCart = loadCartFromStorage() || {};

const initialState = {
  restaurant: persistedCart.restaurant || null, // { _id, name, deliveryTime }
  items: persistedCart.items || [], // [{ menuItem, name, price, quantity, isVeg }]
  coupon: persistedCart.coupon || null, // { code, discountValue, discountType }
  subtotal: persistedCart.subtotal || 0,
  deliveryFee: persistedCart.deliveryFee || 0,
  tax: persistedCart.tax || 0,
  discount: persistedCart.discount || 0,
  total: persistedCart.total || 0
};

const recalculateTotals = (state) => {
  state.subtotal = state.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  
  if (state.items.length === 0) {
    state.restaurant = null;
    state.coupon = null;
    state.deliveryFee = 0;
    state.tax = 0;
    state.discount = 0;
    state.total = 0;
    saveCartToStorage(state);
    return;
  }

  // Set delivery fee
  state.deliveryFee = (state.restaurant?.deliveryTime || 30) > 40 ? 50 : 35;
  
  // 5% GST
  state.tax = Math.round(state.subtotal * 0.05);

  // Apply Coupon discount
  state.discount = 0;
  if (state.coupon) {
    const code = state.coupon.code;
    if (code === 'BLYZO50') {
      state.discount = Math.min(Math.round(state.subtotal * 0.5), 120);
    } else if (code === 'FIRSTORDER') {
      state.discount = 100;
    } else if (code === 'WEEKEND100') {
      state.discount = 100;
    } else if (code === '20OFF') {
      state.discount = Math.min(Math.round(state.subtotal * 0.2), 80);
    } else if (code === 'TRYFAST') {
      state.discount = 30;
    } else if (code === 'WELCOME10') {
      state.discount = Math.round(state.subtotal * 0.10);
    }
  }

  state.total = state.subtotal + state.deliveryFee + state.tax - state.discount;
  saveCartToStorage(state);
};

const cartSlice = createSlice({
  name: 'cart',
  initialState,
  reducers: {
    addToCart: (state, action) => {
      const { restaurant, item } = action.payload;

      // Check if item is from same restaurant, else clear cart
      if (state.restaurant && state.restaurant._id !== restaurant._id) {
        state.items = [];
        state.coupon = null;
      }

      state.restaurant = restaurant;

      const existingItem = state.items.find(i => i.menuItem === (item._id || item.id));
      if (existingItem) {
        existingItem.quantity += 1;
      } else {
        state.items.push({
          menuItem: item._id || item.id,
          name: item.name,
          price: item.price,
          quantity: 1,
          isVeg: item.isVeg
        });
      }
      recalculateTotals(state);
    },
    removeFromCart: (state, action) => {
      const { itemId } = action.payload;
      const existingItem = state.items.find(i => i.menuItem === itemId);
      if (existingItem) {
        if (existingItem.quantity > 1) {
          existingItem.quantity -= 1;
        } else {
          state.items = state.items.filter(i => i.menuItem !== itemId);
        }
      }
      recalculateTotals(state);
    },
    clearItem: (state, action) => {
      const { itemId } = action.payload;
      state.items = state.items.filter(i => i.menuItem !== itemId);
      recalculateTotals(state);
    },
    applyCoupon: (state, action) => {
      state.coupon = action.payload; // { code }
      recalculateTotals(state);
    },
    removeCoupon: (state) => {
      state.coupon = null;
      recalculateTotals(state);
    },
    clearCart: (state) => {
      state.restaurant = null;
      state.items = [];
      state.coupon = null;
      state.subtotal = 0;
      state.deliveryFee = 0;
      state.tax = 0;
      state.discount = 0;
      state.total = 0;
      saveCartToStorage(state);
    }
  }
});

export const { addToCart, removeFromCart, clearItem, applyCoupon, removeCoupon, clearCart } = cartSlice.actions;
export default cartSlice.reducer;
