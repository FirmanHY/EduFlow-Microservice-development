const mongoose = require('mongoose');

const progressSchema = new mongoose.Schema({
  userId: { type: String, required: true },
  courseId: { type: String, required: true },
  completedLessons: { type: [Number], default: [] },
  percentage: { type: Number, default: 0 },
  updatedAt: { type: Date, default: Date.now },
});

progressSchema.index({ userId: 1, courseId: 1 }, { unique: true });

module.exports = mongoose.model('Progress', progressSchema);
