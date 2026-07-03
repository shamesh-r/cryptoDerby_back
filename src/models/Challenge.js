const mongoose = require('mongoose');

const participantSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    selectedCoin: { type: String, default: null },
    coinLockedAt: { type: Date, default: null },
    isWinner: { type: Boolean, default: false },
    payout: { type: Number, default: 0 },
    autoAssigned: { type: Boolean, default: false },
  },
  { _id: false }
);

const challengeSchema = new mongoose.Schema(
  {
    challengeId: { type: String, required: true, unique: true },
    creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['OPEN', 'ACTIVE', 'COMPLETED'], default: 'OPEN' },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    entryAmount: { type: Number, required: true },
    participants: [participantSchema],
    startingPrices: { type: Map, of: Number, default: {} },
    endingPrices: { type: Map, of: Number, default: {} },
    winningCoin: { type: String, default: null },
    totalPool: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Challenge', challengeSchema);
