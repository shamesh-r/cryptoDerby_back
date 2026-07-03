const challengeService = require('../services/challengeService');
const { ok, created, badRequest, notFound } = require('../utils/response');

const create = async (req, res) => {
  try {
    const data = await challengeService.createChallenge(req.user, req.body);
    return created(res, 'Challenge created', { challenge: data });
  } catch (err) {
    return badRequest(res, err.message);
  }
};

const list = async (req, res) => {
  const challenges = await challengeService.listOpenChallenges();
  return ok(res, 'Challenges fetched', { challenges });
};

const getById = async (req, res) => {
  try {
    const challenge = await challengeService.getChallenge(req.params.id, req.user?._id);
    return ok(res, 'Challenge fetched', { challenge });
  } catch {
    return notFound(res, 'Challenge not found');
  }
};

const join = async (req, res) => {
  try {
    const challenge = await challengeService.joinChallenge(req.user, req.params.id);
    return ok(res, 'Joined challenge', { challenge });
  } catch (err) {
    return badRequest(res, err.message);
  }
};

const selectCoin = async (req, res) => {
  try {
    const { selectedCoin } = req.body;
    const challenge = await challengeService.selectCoin(req.user, req.params.id, selectedCoin);
    return ok(res, 'Coin selected', { challenge });
  } catch (err) {
    return badRequest(res, err.message);
  }
};

const myActive = async (req, res) => {
  const challenge = await challengeService.getMyActiveChallenge(req.user._id);
  return ok(res, 'Active challenge fetched', { challenge });
};

const history = async (req, res) => {
  const challenges = await challengeService.getHistory(req.user._id);
  return ok(res, 'History fetched', { challenges });
};

const dashboard = async (req, res) => {
  const data = await challengeService.getDashboard(req.user);
  return ok(res, 'Dashboard fetched', data);
};

module.exports = { create, list, getById, join, selectCoin, myActive, history, dashboard };
