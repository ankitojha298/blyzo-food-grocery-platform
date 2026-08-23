import { Server } from 'socket.io';
import { redisClient } from '../config/redis.js';

let io = null;

export const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true
    }
  });

  io.on('connection', (socket) => {
    console.log(`🔌 Client connected: ${socket.id}`);

    // Join specialized rooms
    socket.on('join_room', (roomName) => {
      socket.join(roomName);
      console.log(`🔌 Client ${socket.id} joined room: ${roomName}`);
    });

    // Receive GPS coordinates from riders
    socket.on('update_location', async (data) => {
      // Expecting data: { riderId, lat, lng, orderId }
      const { riderId, lat, lng, orderId } = data;
      if (!riderId || !lat || !lng) return;

      console.log(`📍 GPS update from rider ${riderId}: [Lat: ${lat}, Lng: ${lng}]`);

      // 1. Update in Redis geospatial storage
      if (redisClient) {
        try {
          // GEOADD syntax: key longitude latitude member
          await redisClient.geoadd('riders:locations', lng, lat, riderId);
        } catch (redisErr) {
          console.error('Failed to update rider location in Redis:', redisErr.message);
        }
      }

      // 2. Broadcast to customer tracking room
      if (orderId) {
        io.to(`order:${orderId}`).emit('rider_location_updated', { lat, lng });
        io.to(`order:${orderId}`).emit('rider:location:update', {
          orderId,
          riderId,
          latitude: lat,
          longitude: lng,
          timestamp: new Date().toISOString()
        });
      }
    });

    socket.on('disconnect', () => {
      console.log(`🔌 Client disconnected: ${socket.id}`);
    });
  });

  return io;
};

export const getIO = () => {
  return io;
};

export const emitToRoom = (room, event, data) => {
  if (io) {
    io.to(room).emit(event, data);
  } else {
    console.warn(`⚠️ Socket.IO not initialized. Cannot emit ${event} to room ${room}.`);
  }
};
