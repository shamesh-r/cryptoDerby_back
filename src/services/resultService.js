const { COIN_IDS } = require('../config/coins');
const { percentChange } = require('../utils/decimal');
const marketService = require('./marketService');
const walletService = require('./walletService');
const User = require('../models/User');
const sseService = require('./sseService');

const mapToObject = (map) => {
  if (!map) return {};
  if (map instanceof Map) return Object.fromEntries(map);
  return map;
};

const rankCoins = (startingPrices, endingPrices) => {
  const start = mapToObject(startingPrices);
  const end = mapToObject(endingPrices);
  const rankings = COIN_IDS.map((coinId) => ({
    coinId,
    percentChange: percentChange(start[coinId], end[coinId]),
  }))
    .sort((a, b) => {
      if (b.percentChange !== a.percentChange) return b.percentChange - a.percentChange;
      return a.coinId.localeCompare(b.coinId);
    })
    .map((item, index) => ({ ...item, rank: index + 1 }));

  return { rankings, winningCoin: rankings[0]?.coinId ?? null };
};

const settleChallenge = async (challenge) => {
  const endingPrices = {};
  for (const coinId of COIN_IDS) {
    endingPrices[coinId] = marketService.getPrice(coinId) ?? challenge.startingPrices?.get?.(coinId) ?? 0;
  }

  challenge.endingPrices = endingPrices;
  const { rankings, winningCoin } = rankCoins(challenge.startingPrices, endingPrices);
  challenge.winningCoin = winningCoin;
  challenge.status = 'COMPLETED';

  const winners = challenge.participants.filter((p) => p.selectedCoin === winningCoin);
  const payoutPerWinner = winners.length > 0 ? challenge.totalPool / winners.length : 0;

  for (const participant of challenge.participants) {
    participant.isWinner = participant.selectedCoin === winningCoin;
    participant.payout = participant.isWinner ? payoutPerWinner : 0;
    if (participant.isWinner && payoutPerWinner > 0) {
      const user = await User.findById(participant.user);
      if (user) {
        await walletService.credit(
          user,
          payoutPerWinner,
          challenge._id,
          `Won challenge ${challenge.challengeId}`
        );
      }
    }
  }

  // Sync wallet balance for all participants (losers already debited; confirms UI state)
  for (const participant of challenge.participants) {
    const user = await User.findById(participant.user);
    if (user) {
      walletService.notifyWalletUpdate(user);
    }
  }

  await challenge.save();

  sseService.broadcast('challenge-completed', {
    challengeId: challenge.challengeId,
    challenge: challenge.toObject(),
    winningCoin,
    rankings,
    currentTime: Date.now(),
  });

  return challenge;
};

module.exports = { rankCoins, settleChallenge };
