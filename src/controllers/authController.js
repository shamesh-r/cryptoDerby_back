const authService = require('../services/authService');
const { created, ok, badRequest } = require('../utils/response');

const register = async (req, res, next) => {
  try {
    const result = await authService.register(req.body);
    return created(res, 'Registered successfully', result);
  } catch (err) {
    return badRequest(res, err.message);
  }
};

const login = async (req, res, next) => {
  try {
    const result = await authService.login(req.body);
    return ok(res, 'Login successful', result);
  } catch (err) {
    return badRequest(res, err.message);
  }
};

const logout = (req, res) => ok(res, 'Logged out successfully');

const me = async (req, res) => ok(res, 'Profile fetched', { user: await authService.getMe(req.user) });

module.exports = { register, login, logout, me };
