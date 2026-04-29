require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');

// Import routes
const authRoutes = require('./routes/auth');
const leadRoutes = require('./routes/leads');
const userRoutes = require('./routes/users');
const analyticsRoutes = require('./routes/analytics');
const followUpRoutes = require('./routes/followUps');

// Import middleware
const errorHandler = require('./middleware/errorHandler');
const notificationService = require('./services/notificationService');

const app = express();
const server = http.createServer(app);

// ── Socket.io ─────────────────────────────────────────
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL || 'http://localhost:3000',
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Init notification service with socket.io
notificationService.init(io);

io.on('connection', (socket) => {
  console.log(`[Socket.io] Client connected: ${socket.id}`);

  // Join user-specific room
  socket.on('join', (userId) => {
    socket.join(`user:${userId}`);
    console.log(`[Socket.io] User ${userId} joined their room`);
  });

  // Handle reconnection
  socket.on('reconnect', () => {
    console.log(`[Socket.io] Client reconnected: ${socket.id}`);
  });

  socket.on('disconnect', () => {
    console.log(`[Socket.io] Client disconnected: ${socket.id}`);
  });

  // Error handling
  socket.on('error', (error) => {
    console.error(`[Socket.io] Error for socket ${socket.id}:`, error);
  });
});

// Export io for use in other modules
module.exports.io = io;

// ── Express Middleware ─────────────────────────────────
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:3000',
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logger (simple)
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ── Routes ────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/leads', leadRoutes);
app.use('/api/users', userRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/follow-ups', followUpRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString(), environment: process.env.NODE_ENV || 'development' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found', details: {} });
});

// Global error handler
app.use(errorHandler);

// ── MongoDB Connection ─────────────────────────────────
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
    });
    console.log('[MongoDB] Connected successfully to property_dealer_crm');
  } catch (err) {
    console.error('[MongoDB] Connection error:', err.message);
    process.exit(1);
  }
};

// ── Start Server ───────────────────────────────────────
const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  server.listen(PORT, () => {
    console.log(`[Server] PropCRM Backend running on http://localhost:${PORT}`);
    console.log(`[Server] Environment: ${process.env.NODE_ENV || 'development'}`);
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('[Server] SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    mongoose.connection.close();
    process.exit(0);
  });
});

module.exports = app;
// Updated on Wed Apr 29 23:02:36 PKT 2026
// Updated on Wed Apr 29 23:02:38 PKT 2026
// Updated on Wed Apr 29 23:02:39 PKT 2026
// Updated on Wed Apr 29 23:02:41 PKT 2026
// Updated on Wed Apr 29 23:02:42 PKT 2026
// Updated on Wed Apr 29 23:02:43 PKT 2026
// Updated on Wed Apr 29 23:02:44 PKT 2026
// Updated on Wed Apr 29 23:02:46 PKT 2026
// Updated on Wed Apr 29 23:02:47 PKT 2026
// Updated on Wed Apr 29 23:02:48 PKT 2026
// Updated on Wed Apr 29 23:02:50 PKT 2026
// Updated on Wed Apr 29 23:02:51 PKT 2026
// Updated on Wed Apr 29 23:02:52 PKT 2026
// Updated on Wed Apr 29 23:02:54 PKT 2026
// Updated on Wed Apr 29 23:02:55 PKT 2026
// Updated on Wed Apr 29 23:02:56 PKT 2026
// Updated on Wed Apr 29 23:02:58 PKT 2026
// Updated on Wed Apr 29 23:02:59 PKT 2026
// Updated on Wed Apr 29 23:03:00 PKT 2026
// Updated on Wed Apr 29 23:03:02 PKT 2026
// Updated on Wed Apr 29 23:03:03 PKT 2026
// Updated on Wed Apr 29 23:03:05 PKT 2026
// Updated on Wed Apr 29 23:03:06 PKT 2026
// Updated on Wed Apr 29 23:03:07 PKT 2026
// Updated on Wed Apr 29 23:03:09 PKT 2026
// Updated on Wed Apr 29 23:03:11 PKT 2026
// Updated on Wed Apr 29 23:03:12 PKT 2026
// Updated on Wed Apr 29 23:03:14 PKT 2026
// Updated on Wed Apr 29 23:03:15 PKT 2026
// Updated on Wed Apr 29 23:03:16 PKT 2026
