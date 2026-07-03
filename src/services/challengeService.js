const Challenge = require('../models/Challenge');
const User = require('../models/User');
const { COIN_IDS, getCoinById } = require('../config/coins');
const { withServerTime } = require('../utils/response');
const { percentChange } = require('../utils/decimal');
const walletService = require('./walletService');
const marketService = require('./marketService');
const resultService = require('./resultService');
const sseService = require('./sseService');

const generateChallengeId = async () => {
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const count = await Challenge.countDocuments();
  return `CD-${date}-${String(count + 1).padStart(3, '0')}`;
};

const mapToObject = (map) => {
  if (!map) return {};
  if (map instanceof Map) return Object.fromEntries(map);
  return map;
};

const formatChallenge = (challenge, userId = null) => {
  const obj = challenge.toObject ? challenge.toObject() : challenge;
  const startingPrices = mapToObject(obj.startingPrices);
  const endingPrices = mapToObject(obj.endingPrices);
  const prices = marketService.getAllPrices();

  const rankings = COIN_IDS.map((coinId) => {
    const start = startingPrices[coinId];
    const current = obj.status === 'COMPLETED' ? endingPrices[coinId] : prices[coinId]?.usd;
    return {
      coinId,
      ...getCoinById(coinId),
      startPrice: start ?? null,
      currentPrice: current ?? null,
      percentChange: start && current ? percentChange(start, current) : 0,
    };
  })
    .sort((a, b) => {
      if (b.percentChange !== a.percentChange) return b.percentChange - a.percentChange;
      return a.coinId.localeCompare(b.coinId);
    })
    .map((r, i) => ({ ...r, rank: i + 1 }));

  const myParticipant = userId
    ? obj.participants?.find((p) => p.user?.toString() === userId.toString() || p.user?._id?.toString() === userId.toString())
    : null;

  return withServerTime({
    ...obj,
    startingPrices,
    endingPrices,
    rankings,
    myParticipant,
    participantCount: obj.participants?.length ?? 0,
  });
};

const userHasActiveChallenge = async (userId, excludeId = null) => {
  const query = {
    status: { $in: ['OPEN', 'ACTIVE'] },
    $or: [{ creator: userId }, { 'participants.user': userId }],
  };
  if (excludeId) query._id = { $ne: excludeId };
  return Challenge.findOne(query);
};

const createChallenge = async (user, { startTime, endTime, entryAmount }) => {
  const start = new Date(startTime);
  const end = new Date(endTime);
  const amount = Number(entryAmount);
  const now = Date.now();

  if (start.getTime() < now + 2 * 60 * 1000) throw new Error('Start time must be at least 2 minutes in the future');
  if (end <= start) throw new Error('End time must be after start time');
  if (!amount || amount <= 0) throw new Error('Entry amount must be greater than 0');

  const active = await userHasActiveChallenge(user._id);
  if (active) throw new Error('You already have an active challenge');

  if (user.walletBalance < amount) throw new Error('Insufficient wallet balance');

  const challengeId = await generateChallengeId();
  const challenge = await Challenge.create({
    challengeId,
    creator: user._id,
    startTime: start,
    endTime: end,
    entryAmount: amount,
    totalPool: amount,
    participants: [{ user: user._id }],
  });

  await walletService.debit(user, amount, challenge._id, `Entry for challenge ${challengeId}`);

  sseService.broadcast('challenge-updated', formatChallenge(await challenge.populate('creator participants.user', 'username')));
  return formatChallenge(challenge, user._id);
};

const joinChallenge = async (user, challengeId) => {
  const challenge = await Challenge.findById(challengeId);
  if (!challenge) throw new Error('Challenge not found');
  if (challenge.status !== 'OPEN') throw new Error('Challenge is not open for joining');
  if (new Date() >= challenge.startTime) throw new Error('Participation period has ended');

  const already = challenge.participants.some((p) => p.user.toString() === user._id.toString());
  if (already) throw new Error('Already joined this challenge');

  const active = await userHasActiveChallenge(user._id, challenge._id);
  if (active) throw new Error('You already have an active challenge');

  if (user.walletBalance < challenge.entryAmount) throw new Error('Insufficient wallet balance');

  challenge.participants.push({ user: user._id });
  challenge.totalPool += challenge.entryAmount;
  await challenge.save();
  await walletService.debit(user, challenge.entryAmount, challenge._id, `Joined challenge ${challenge.challengeId}`);

  const populated = await Challenge.findById(challenge._id).populate('creator participants.user', 'username');
  sseService.broadcast('challenge-updated', formatChallenge(populated));
  return formatChallenge(populated, user._id);
};

const selectCoin = async (user, challengeId, selectedCoin) => {
  const challenge = await Challenge.findById(challengeId);
  if (!challenge) throw new Error('Challenge not found');
  if (challenge.status !== 'OPEN') throw new Error('Coin selection only allowed before challenge starts');
  if (new Date() >= challenge.startTime) throw new Error('Coin selection period has ended');
  if (!COIN_IDS.includes(selectedCoin)) throw new Error('Invalid coin selection');

  const participant = challenge.participants.find((p) => p.user.toString() === user._id.toString());
  if (!participant) throw new Error('You are not a participant');
  if (participant.coinLockedAt) throw new Error('Coin selection already locked');

  participant.selectedCoin = selectedCoin;
  participant.coinLockedAt = new Date();
  await challenge.save();

  const populated = await Challenge.findById(challenge._id).populate('creator participants.user', 'username');
  sseService.broadcast('challenge-updated', formatChallenge(populated));
  return formatChallenge(populated, user._id);
};

const listOpenChallenges = async () => {
  const challenges = await Challenge.find({ status: 'OPEN' })
    .sort({ startTime: 1 })
    .populate('creator', 'username')
    .populate('participants.user', 'username');
  return challenges.map((c) => formatChallenge(c));
};

const getChallenge = async (id, userId = null) => {
  const challenge = await Challenge.findById(id)
    .populate('creator', 'username')
    .populate('participants.user', 'username');
  if (!challenge) throw new Error('Challenge not found');
  return formatChallenge(challenge, userId);
};

const getMyActiveChallenge = async (userId) => {
  const challenge = await Challenge.findOne({
    status: { $in: ['OPEN', 'ACTIVE'] },
    $or: [{ creator: userId }, { 'participants.user': userId }],
  })
    .sort({ createdAt: -1 })
    .populate('creator', 'username')
    .populate('participants.user', 'username');
  return challenge ? formatChallenge(challenge, userId) : null;
};

const getHistory = async (userId) => {
  const challenges = await Challenge.find({
    status: 'COMPLETED',
    'participants.user': userId,
  })
    .sort({ endTime: -1 })
    .populate('creator', 'username')
    .populate('participants.user', 'username');

  return challenges.map((c) => {
    const formatted = formatChallenge(c, userId);
    const me = formatted.myParticipant;
    return {
      ...formatted,
      profitLoss: me?.isWinner ? me.payout - c.entryAmount : -c.entryAmount,
    };
  });
};

const getDashboard = async (user) => {
  const [openChallenges, myActive, history, market] = await Promise.all([
    listOpenChallenges(),
    getMyActiveChallenge(user._id),
    getHistory(user._id),
    marketService.getMarketOverview(),
  ]);

  return withServerTime({
    walletBalance: user.walletBalance,
    openChallenges,
    myActiveChallenge: myActive,
    lastChallenge: history[0] ?? null,
    market,
  });
};

const activateChallenge = async (challenge) => {
  for (const participant of challenge.participants) {
    if (!participant.selectedCoin) {
      participant.selectedCoin = COIN_IDS[Math.floor(Math.random() * COIN_IDS.length)];
      participant.autoAssigned = true;
      participant.coinLockedAt = new Date();
    }
  }

  const startingPrices = {};
  for (const coinId of COIN_IDS) {
    startingPrices[coinId] = marketService.getPrice(coinId) ?? 0;
  }

  challenge.startingPrices = startingPrices;
  challenge.status = 'ACTIVE';
  await challenge.save();

  const populated = await Challenge.findById(challenge._id).populate('creator participants.user', 'username');
  sseService.broadcast('challenge-activated', formatChallenge(populated));
  return populated;
};

const completeChallenge = async (challenge) => {
  await resultService.settleChallenge(challenge);
};

module.exports = {
  createChallenge,
  joinChallenge,
  selectCoin,
  listOpenChallenges,
  getChallenge,
  getMyActiveChallenge,
  getHistory,
  getDashboard,
  activateChallenge,
  completeChallenge,
  formatChallenge,
};
