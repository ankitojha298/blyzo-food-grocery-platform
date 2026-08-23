import { consumer } from '../config/kafka.js';
import { getQueue } from '../queues/queue.js';
import { Notification } from '../models/index.js';

export const startKafkaConsumer = async () => {
  try {
    await consumer.connect();
    await consumer.subscribe({ topic: 'ORDER_EVENTS', fromBeginning: false });

    console.log('🟢 Kafka Consumer listening to ORDER_EVENTS topic...');

    await consumer.run({
      eachMessage: async ({ topic, partition, message }) => {
        const payload = JSON.parse(message.value.toString());
        const { eventType, orderId, status, data } = payload;
        
        console.log(`📥 Kafka Event received: [${eventType}] for Order ${orderId}`);

        // Add to Notification Database
        try {
          if (data && data.customer) {
            const customerId = typeof data.customer === 'object' ? data.customer._id : data.customer;
            
            let title = 'Order Update';
            let messageText = `Your order ${orderId} status is now: ${status}`;

            if (eventType === 'ORDER_CONFIRMED') {
              title = 'Order Confirmed! 🎉';
              messageText = `The restaurant is preparing your delicious meal from ${data.restaurant.name}.`;
            } else if (eventType === 'ORDER_RIDER_ASSIGNED') {
              title = 'Rider Assigned 🚴';
              messageText = 'A delivery partner has been assigned and is heading to the restaurant.';
            } else if (eventType === 'ORDER_DELIVERED') {
              title = 'Order Delivered! 😋';
              messageText = `Hope you enjoyed your meal! Order ${orderId} was delivered successfully.`;
            }

            await Notification.create({
              user: customerId,
              title,
              message: messageText,
              type: eventType
            });
          }
        } catch (dbErr) {
          console.error('Failed to save notification log to DB:', dbErr.message);
        }

        // Trigger emails asynchronously by pushing to BullMQ notification-queue
        const notificationQueue = getQueue('notification-queue');

        if (eventType === 'ORDER_CONFIRMED' && data.customer?.email) {
          await notificationQueue.add('send-email', {
            to: data.customer.email,
            subject: `BLYZO Order Confirmed - ${orderId}`,
            text: `Hi ${data.customer.name},\n\nYour BLYZO order ${orderId} has been confirmed. Total paid: ₹${data.total}.\n\nFood. Fast. Fresh.\nTeam BLYZO`,
            html: `<p>Hi <b>${data.customer.name}</b>,</p><p>Your BLYZO order <b>${orderId}</b> has been confirmed!</p><p>Total Paid: <b>₹${data.total}</b></p><br/><p>Food. Fast. Fresh.<br/>Team BLYZO</p>`
          });
        } else if (eventType === 'ORDER_DELIVERED' && data.customer?.email) {
          await notificationQueue.add('send-email', {
            to: data.customer.email,
            subject: `Delivered: BLYZO Order - ${orderId}`,
            text: `Hi ${data.customer.name},\n\nYour BLYZO order ${orderId} has been successfully delivered. Thank you for ordering!\n\nTeam BLYZO`,
            html: `<p>Hi <b>${data.customer.name}</b>,</p><p>Your BLYZO order <b>${orderId}</b> has been successfully delivered!</p><p>Thank you for ordering with BLYZO.</p><br/><p>Team BLYZO</p>`
          });
        }
      }
    });
  } catch (error) {
    console.error('🔴 Failed to start Kafka consumer:', error.message);
  }
};
