const mongoose = require("mongoose");

const vocabItemSchema = new mongoose.Schema(
  {
    material_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Material",
      required: true,
    },

    word: {
      type: String,
      required: true,
      trim: true,
    },

    translation: {
      type: String,
      required: true,
      trim: true,
    },

    example_sentence: {
      type: String,
      default: "",
    },

    image_url: {
      type: String,
      default: null,
    },

    is_active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("VocabItem", vocabItemSchema);
