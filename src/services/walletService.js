const WalletTransaction = require('../models/WalletTransaction');
const { roundMoney } = require('../utils/decimal');
const sseService = require('./sseService');

const notifyWalletUpdate = (user) => {
  sseService.broadcast('wallet-updated', {
    userId: user._id.toString(),
    balance: user.walletBalance,
    currentTime: Date.now(),
  });
};

const debit = async (user, amount, challengeId, description) => {
  if (user.walletBalance < amount) {
    throw new Error('Insufficient wallet balance');
  }
  user.walletBalance = roundMoney(user.walletBalance - amount);
  await user.save();
  await WalletTransaction.create({
    user: user._id,
    challenge: challengeId,
    type: 'DEBIT',
    amount,
    balanceAfter: user.walletBalance,
    description,
  });
  notifyWalletUpdate(user);
  return user.walletBalance;
};

const credit = async (user, amount, challengeId, description) => {
  user.walletBalance = roundMoney(user.walletBalance + amount);
  await user.save();
  await WalletTransaction.create({
    user: user._id,
    challenge: challengeId,
    type: 'CREDIT',
    amount,
    balanceAfter: user.walletBalance,
    description,
  });
  notifyWalletUpdate(user);
  return user.walletBalance;
};

const getTransactions = async (userId, limit = 50) =>
  WalletTransaction.find({ user: userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('challenge', 'challengeId status');

module.exports = { debit, credit, getTransactions, notifyWalletUpdate };
