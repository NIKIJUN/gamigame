const mongoose = require("mongoose");

const vocabProgressSchema = new mongoose.Schema(
  {
    student_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    vocab_item_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "VocabItem",
      required: true,
    },

    box: {
      type: Number,
      enum: [1, 2, 3],
      default: 1,
    },

    last_reviewed_at: {
      type: Date,
      default: Date.now,
    },

    next_review_at: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

vocabProgressSchema.index({ student_id: 1, vocab_item_id: 1 }, { unique: true });

module.exports = mongoose.model("VocabProgress", vocabProgressSchema);
