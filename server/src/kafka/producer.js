import { producer, isMockKafka } from '../config/kafka.js';

/**
 * Publishes order lifecycle events to Kafka topics.
 * @param {string} eventType 
 * @param {object} orderData 
 */
export const publishOrderEvent = async (eventType, orderData) => {
  try {
    const payload = {
      eventType,
      orderId: orderData.orderId,
      status: orderData.status,
      timestamp: new Date().toISOString(),
      data: orderData
    };

    const messages = [{
      key: orderData.orderId,
      value: JSON.stringify(payload)
    }];

    await producer.send({
      topic: 'ORDER_EVENTS',
      messages
    });

    console.log(`📦 Kafka Event [${eventType}] published successfully for order ${orderData.orderId}`);
  } catch (error) {
    console.error(`❌ Failed to publish Kafka event [${eventType}] for order ${orderData?.orderId}:`, error.message);
  }
};
