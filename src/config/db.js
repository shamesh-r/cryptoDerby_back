const mongoose = require('mongoose');
const { mongodbUri } = require('./env');

let memoryServer = null;

const connectDB = async () => {
  let uri = mongodbUri;

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log('MongoDB connected');
    return;
  } catch (err) {
    if (process.env.USE_MEMORY_DB === 'false') throw err;
    console.warn('Local MongoDB unavailable, starting in-memory database...');
  }

  const { MongoMemoryServer } = require('mongodb-memory-server');
  memoryServer = await MongoMemoryServer.create();
  uri = memoryServer.getUri();
  await mongoose.connect(uri);
  console.log('In-memory MongoDB connected');
};

module.exports = connectDB;
