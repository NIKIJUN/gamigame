const mongoose = require("mongoose");
const VocabItem = require("../models/VocabItem");
const VocabProgress = require("../models/VocabProgress");
const Material = require("../models/Material");
const { successResponse, errorResponse } = require("../utils/response");
const { isValidObjectId } = require("../middleware/authMiddleware");

const BOX_INTERVAL_DAYS = { 1: 1, 2: 3, 3: 7 };

const getVocabByMaterial = async (req, res) => {
  try {
    const { materialId } = req.params;

    const vocabItems = await VocabItem.find({
      material_id: materialId,
      is_active: true,
    }).sort({ createdAt: 1 });

    return successResponse(res, 200, "Daftar kosakata berhasil diambil", {
      vocab_items: vocabItems,
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [
      error.message,
    ]);
  }
};

const createVocabItem = async (req, res) => {
  try {
    const { materialId } = req.params;
    const { word, translation, example_sentence, image_url } = req.body;

    const material = await Material.findById(materialId);

    if (!material) {
      return errorResponse(res, 404, "Materi tidak ditemukan", []);
    }

    const vocabItem = await VocabItem.create({
      material_id: materialId,
      word,
      translation,
      example_sentence,
      image_url,
    });

    return successResponse(res, 201, "Kosakata berhasil ditambahkan", {
      vocab_item: vocabItem,
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [
      error.message,
    ]);
  }
};

const deleteVocabItem = async (req, res) => {
  try {
    const { vocabItemId } = req.params;

    const vocabItem = await VocabItem.findByIdAndUpdate(
      vocabItemId,
      { is_active: false },
      { new: true }
    );

    if (!vocabItem) {
      return errorResponse(res, 404, "Kosakata tidak ditemukan", []);
    }

    return successResponse(res, 200, "Kosakata berhasil dihapus", {
      vocab_item: vocabItem,
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [
      error.message,
    ]);
  }
};

const getVocabReview = async (req, res) => {
  try {
    const { studentId } = req.params;
    const now = new Date();

    const dueProgress = await VocabProgress.find({
      student_id: studentId,
      next_review_at: { $lte: now },
    }).populate({
      path: "vocab_item_id",
      match: { is_active: true },
    });

    const dueCards = dueProgress
      .filter((progress) => progress.vocab_item_id)
      .map((progress) => ({
        vocab_item: progress.vocab_item_id,
        box: progress.box,
        last_reviewed_at: progress.last_reviewed_at,
        next_review_at: progress.next_review_at,
        is_new: false,
      }));

    const reviewedVocabItemIds = await VocabProgress.find({
      student_id: studentId,
    }).distinct("vocab_item_id");

    const newVocabItems = await VocabItem.find({
      is_active: true,
      _id: { $nin: reviewedVocabItemIds },
    }).limit(10);

    const newCards = newVocabItems.map((item) => ({
      vocab_item: item,
      box: 1,
      last_reviewed_at: null,
      next_review_at: null,
      is_new: true,
    }));

    return successResponse(res, 200, "Kartu review berhasil diambil", {
      due_cards: dueCards,
      new_cards: newCards,
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [
      error.message,
    ]);
  }
};

// GET /api/students/:studentId/vocab-boxes
// Jumlah kata siswa di tiap kotak Leitner (1, 2, 3). Kata yang sudah
// dinonaktifkan guru tidak dihitung, sama seperti di getVocabReview.
const getVocabBoxCounts = async (req, res) => {
  try {
    // Validasi ID dan hak akses sudah ditangani requireStudentAccess di rute
    const { studentId } = req.params;

    const grouped = await VocabProgress.aggregate([
      { $match: { student_id: new mongoose.Types.ObjectId(studentId) } },
      {
        $lookup: {
          from: VocabItem.collection.name,
          localField: "vocab_item_id",
          foreignField: "_id",
          as: "vocab_item",
        },
      },
      { $match: { "vocab_item.is_active": true } },
      { $group: { _id: "$box", count: { $sum: 1 } } },
    ]);

    const countByBox = Object.fromEntries(grouped.map(({ _id, count }) => [_id, count]));
    const boxes = [1, 2, 3].map((box) => ({ box, count: countByBox[box] || 0 }));

    return successResponse(res, 200, "Jumlah kata per kotak berhasil diambil", {
      boxes,
      total: boxes.reduce((sum, { count }) => sum + count, 0),
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [
      error.message,
    ]);
  }
};

const submitVocabAnswer = async (req, res) => {
  try {
    // Pemilik progres selalu pengguna yang login; student_id di body diabaikan
    // supaya siswa tidak bisa menulis progres siswa lain.
    const student_id = req.user.id;
    const { vocab_item_id, is_correct } = req.body;

    if (!vocab_item_id || typeof is_correct !== "boolean") {
      return errorResponse(res, 400, "Data jawaban tidak lengkap", []);
    }

    if (!isValidObjectId(vocab_item_id)) {
      return errorResponse(res, 400, "ID kosakata tidak valid", []);
    }

    let progress = await VocabProgress.findOne({ student_id, vocab_item_id });
    const previousBox = progress ? progress.box : 1;
    const newBox = is_correct ? Math.min(previousBox + 1, 3) : 1;

    const now = new Date();
    const nextReviewAt = new Date(
      now.getTime() + BOX_INTERVAL_DAYS[newBox] * 24 * 60 * 60 * 1000
    );

    if (progress) {
      progress.box = newBox;
      progress.last_reviewed_at = now;
      progress.next_review_at = nextReviewAt;
      await progress.save();
    } else {
      progress = await VocabProgress.create({
        student_id,
        vocab_item_id,
        box: newBox,
        last_reviewed_at: now,
        next_review_at: nextReviewAt,
      });
    }

    const justMastered = newBox === 3 && previousBox !== 3;

    if (justMastered) {
      // TODO: integrasi sistem poin server-side, menunggu keputusan arsitektur.
      // Belum ada fungsi penambahan poin server-side di project ini (poin kuis
      // saat ini hanya dihitung di localStorage sisi client) — begitu tersedia,
      // panggil fungsi tsb di sini dengan (student_id).
    }

    return successResponse(res, 200, "Jawaban berhasil disimpan", {
      progress,
      justMastered,
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [
      error.message,
    ]);
  }
};

module.exports = {
  getVocabByMaterial,
  createVocabItem,
  deleteVocabItem,
  getVocabReview,
  getVocabBoxCounts,
  submitVocabAnswer,
};
