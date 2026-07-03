const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { initialWalletBalance, jwtSecret, jwtExpiresIn } = require('../config/env');

const signToken = (userId) => jwt.sign({ userId }, jwtSecret, { expiresIn: jwtExpiresIn });

const register = async ({ username, email, password }) => {
  if (!username || !email || !password) throw new Error('Username, email and password are required');
  if (password.length < 6) throw new Error('Password must be at least 6 characters');

  const exists = await User.findOne({ $or: [{ email }, { username }] });
  if (exists) throw new Error('Username or email already exists');

  const user = await User.create({
    username,
    email,
    password,
    walletBalance: initialWalletBalance,
  });

  return { user: user.toSafeJSON(), token: signToken(user._id) };
};

const login = async ({ email, password }) => {
  if (!email || !password) throw new Error('Email and password are required');
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) throw new Error('Invalid credentials');
  const valid = await user.comparePassword(password);
  if (!valid) throw new Error('Invalid credentials');
  return { user: user.toSafeJSON(), token: signToken(user._id) };
};

const getMe = async (user) => user.toSafeJSON();

module.exports = { register, login, getMe };
