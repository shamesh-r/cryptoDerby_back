const withServerTime = (data = {}) => ({
  ...data,
  currentTime: Date.now(),
});

const ok = (res, message, data = {}) =>
  res.json({ success: true, message, data: withServerTime(data) });

const created = (res, message, data = {}) =>
  res.status(201).json({ success: true, message, data: withServerTime(data) });

const badRequest = (res, message, errors = []) =>
  res.status(400).json({ success: false, message, errors });

const unauthorized = (res, message = 'Unauthorized') =>
  res.status(401).json({ success: false, message });

const notFound = (res, message = 'Not found') =>
  res.status(404).json({ success: false, message });

const serverError = (res, message = 'Internal server error') =>
  res.status(500).json({ success: false, message });

module.exports = { withServerTime, ok, created, badRequest, unauthorized, notFound, serverError };
