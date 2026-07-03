const marketService = require('../services/marketService');
const walletService = require('../services/walletService');
const { COINS } = require('../config/coins');
const { ok } = require('../utils/response');

const overview = (req, res) => ok(res, 'Market overview', marketService.getMarketOverview());

const coins = (req, res) => ok(res, 'Coins list', { coins: COINS, currentTime: Date.now() });

const transactions = async (req, res) => {
  const transactions = await walletService.getTransactions(req.user._id);
  return ok(res, 'Transactions fetched', { transactions, currentTime: Date.now() });
};

module.exports = { overview, coins, transactions };
