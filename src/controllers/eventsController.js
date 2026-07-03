const mongoose = require('mongoose');
const sseService = require('../services/sseService');

const stream = (req, res) => {
  sseService.addClient(res);
};

const health = async (req, res) => {
  const dbState = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  res.json({
    success: true,
    message: 'OK',
    data: { status: 'healthy', database: dbState, currentTime: Date.now() },
  });
};

module.exports = { stream, health };
