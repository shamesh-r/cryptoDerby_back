const cron = require('node-cron');
const Challenge = require('../models/Challenge');
const challengeService = require('./challengeService');

const tick = async () => {
  const now = new Date();

  const toActivate = await Challenge.find({ status: 'OPEN', startTime: { $lte: now } });
  for (const challenge of toActivate) {
    try {
      await challengeService.activateChallenge(challenge);
      console.log(`Activated challenge ${challenge.challengeId}`);
    } catch (err) {
      console.error(`Failed to activate ${challenge.challengeId}:`, err.message);
    }
  }

  const toComplete = await Challenge.find({ status: 'ACTIVE', endTime: { $lte: now } });
  for (const challenge of toComplete) {
    try {
      await challengeService.completeChallenge(challenge);
      console.log(`Completed challenge ${challenge.challengeId}`);
    } catch (err) {
      console.error(`Failed to complete ${challenge.challengeId}:`, err.message);
    }
  }
};

const startScheduler = () => {
  cron.schedule('*/30 * * * * *', tick);
  console.log('Challenge scheduler started');
};

module.exports = { startScheduler, tick };
