require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./src/config/db');
const { port, corsOrigin } = require('./src/config/env');
const routes = require('./src/routes');
const errorHandler = require('./src/middleware/errorHandler');
const marketService = require('./src/services/marketService');
const schedulerService = require('./src/services/schedulerService');

const app = express();

app.use(cors({ origin: corsOrigin, credentials: true }));
app.use(express.json());

app.use('/api', routes);

app.use(errorHandler);

const start = async () => {
  await connectDB();
  marketService.startPolling();
  schedulerService.startScheduler();

  app.listen(port, () => {
    console.log(`Crypto Derby API running on port ${port}`);
  });
};

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
