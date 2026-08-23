/**
 * BLYZO Order State Machine Transitions
 * Defines the standard lifecycle and ensures only valid progressions can occur.
 */

const STATE_TRANSITIONS = {
  PLACED: ['CONFIRMED', 'PAYMENT_FAILED', 'RESTAURANT_REJECTED', 'CANCELLED'],
  PAYMENT_FAILED: [], // Terminal failed state
  RESTAURANT_REJECTED: ['CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY_FOR_PICKUP', 'CANCELLED'],
  READY_FOR_PICKUP: ['RIDER_ASSIGNED', 'CANCELLED'],
  RIDER_ASSIGNED: ['PICKED_UP', 'CANCELLED'],
  PICKED_UP: ['OUT_FOR_DELIVERY', 'DELIVERY_FAILED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'DELIVERY_FAILED'],
  DELIVERED: [], // Terminal success state
  DELIVERY_FAILED: ['CANCELLED'],
  CANCELLED: [] // Terminal cancelled state
};

/**
 * Validates whether an order can transition from currentStatus to nextStatus.
 * @param {string} currentStatus 
 * @param {string} nextStatus 
 * @returns {boolean}
 */
export const isValidTransition = (currentStatus, nextStatus) => {
  if (!STATE_TRANSITIONS[currentStatus]) {
    return false;
  }
  return STATE_TRANSITIONS[currentStatus].includes(nextStatus);
};

export const getAvailableTransitions = (currentStatus) => {
  return STATE_TRANSITIONS[currentStatus] || [];
};
