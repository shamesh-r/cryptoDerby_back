const toNumber = (value, fallback = 0) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const percentChange = (start, end) => {
  const s = toNumber(start);
  const e = toNumber(end);
  if (s <= 0 || !Number.isFinite(s) || !Number.isFinite(e)) return 0;
  return Number((((e - s) / s) * 100).toFixed(6));
};

const roundMoney = (value) => Number(toNumber(value).toFixed(2));

module.exports = { toNumber, percentChange, roundMoney };
