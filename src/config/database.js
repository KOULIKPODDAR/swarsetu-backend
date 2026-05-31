const mongoose = require('mongoose');
const logger   = require('./logger');

async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    
    logger.info('✅ MongoDB connected successfully');

    mongoose.connection.on('error', (err) => {
      logger.error('MongoDB error: ' + err);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
    });

  } catch (err) {
    logger.error('❌ MongoDB connection failed: ' + err.message);
    process.exit(1);
  }
}

module.exports = { connectDB };