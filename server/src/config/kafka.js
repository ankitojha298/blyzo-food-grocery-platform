import { Kafka } from 'kafkajs';
import EventEmitter from 'events';
import dotenv from 'dotenv';

dotenv.config();

const KAFKA_BROKERS = process.env.KAFKA_BROKERS ? process.env.KAFKA_BROKERS.split(',') : ['localhost:9092'];

let kafkaClient = null;
let producer = null;
let consumer = null;
let isMockKafka = false;

// Mock Kafka using EventEmitter
class MockKafkaProducer extends EventEmitter {
  async connect() {
    console.log('🟢 Mock Kafka Producer Connected');
    return true;
  }
  async disconnect() {
    return true;
  }
  async send({ topic, messages }) {
    for (const msg of messages) {
      this.emit('message', { topic, message: msg });
    }
    return [{ topicName: topic, partition: 0, errorCode: 0, baseOffset: '0' }];
  }
}

class MockKafkaConsumer extends EventEmitter {
  constructor(producerInstance) {
    super();
    this.producer = producerInstance;
  }

  async connect() {
    console.log('🟢 Mock Kafka Consumer Connected');
    return true;
  }
  async subscribe({ topic, fromBeginning }) {
    console.log(`🟢 Mock Kafka Subscribed to topic: ${topic}`);
    this.producer.on('message', (event) => {
      if (event.topic === topic) {
        this.emit('message', event.message);
      }
    });
    return true;
  }
  async run({ eachMessage }) {
    this.on('message', async (message) => {
      try {
        const payload = {
          topic: 'ORDER_EVENTS',
          partition: 0,
          message: {
            value: Buffer.from(message.value),
            key: message.key ? Buffer.from(message.key) : null,
          }
        };
        await eachMessage(payload);
      } catch (err) {
        console.error('❌ Error processing mock Kafka message:', err.message);
      }
    });
  }
  async disconnect() {
    return true;
  }
}

const initializeKafka = async () => {
  if (process.env.NODE_ENV === 'test') {
    // Force mock in test environments to speed up tests and avoid hanging sockets
    isMockKafka = true;
    const mockProducer = new MockKafkaProducer();
    producer = mockProducer;
    consumer = new MockKafkaConsumer(mockProducer);
    return;
  }

  try {
    kafkaClient = new Kafka({
      clientId: 'blyzo-app',
      brokers: KAFKA_BROKERS,
      connectionTimeout: 1000,
      initialRetryTime: 100,
      retries: 1
    });

    producer = kafkaClient.producer();
    consumer = kafkaClient.consumer({ groupId: 'blyzo-group' });

    await producer.connect();
    console.log('🟢 Kafka Producer connected successfully');
  } catch (error) {
    console.warn(`⚠️ Kafka Connection Failed: ${error.message}. Swapping to Mock Kafka.`);
    isMockKafka = true;
    const mockProducer = new MockKafkaProducer();
    producer = mockProducer;
    consumer = new MockKafkaConsumer(mockProducer);
  }
};

export { initializeKafka, producer, consumer, isMockKafka };
