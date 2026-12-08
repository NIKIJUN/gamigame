const Quiz = require("../models/Quiz");
const QuizResult = require("../models/QuizResult");
const { successResponse, errorResponse } = require("../utils/response");
const { canAccessStudent, isValidObjectId } = require("../middleware/authMiddleware");
// Siswa tidak menerima kunci jawaban (answers[].correct_answer_index, soal kuis yang di-populate)
const { resultForViewer } = require("../utils/answerKey");
const {
  getDecisionTreeRecommendation,
  calculateSkillScores,
} = require("../services/decisionTreeService");

// ─── Penilaian di server ──────────────────────────────────────────────────────
// Satu-satunya masukan dari siswa adalah pilihan jawabannya. Kunci jawaban dibaca
// dari dokumen kuis. Rumus skor, poin, dan nilai aspek sama dengan sebelumnya;
// fungsi ini hanya menyatukan kode yang dulu ditulis dua kali (kuis & remedial).
// null = soal tidak dijawab (mis. waktu habis) dan dinilai salah.
const gradeSubmission = (quiz, selectedAnswers) => {
  if (!Array.isArray(selectedAnswers)) {
    return { error: "Format jawaban tidak valid" };
  }

  if (selectedAnswers.length !== quiz.questions.length) {
    return { error: "Jumlah jawaban tidak sesuai dengan jumlah soal" };
  }

  const isValidChoice = (choice, question) =>
    choice === null ||
    (Number.isInteger(choice) && choice >= 0 && choice < question.options.length);

  if (!selectedAnswers.every((choice, index) => isValidChoice(choice, quiz.questions[index]))) {
    return { error: "Pilihan jawaban tidak valid" };
  }

  const answers = quiz.questions.map((question, index) => {
    const selectedAnswerIndex = selectedAnswers[index];
    const isCorrect = selectedAnswerIndex === question.correct_answer_index;

    return {
      question_index: index,
      selected_answer_index: selectedAnswerIndex,
      correct_answer_index: question.correct_answer_index,
      is_correct: isCorrect,
      skill_focus: question.skill_focus,
    };
  });

  const totalCorrect = answers.filter((answer) => answer.is_correct).length;
  const totalQuestions = quiz.questions.length;
  const score = Math.round((totalCorrect / totalQuestions) * 100);
  const earnedPoints = Math.round((score / 100) * quiz.total_points);

  const skillScores = calculateSkillScores(answers);

  return { answers, totalCorrect, totalQuestions, score, earnedPoints, skillScores };
};

const submitQuizResult = async (req, res) => {
  try {
    const { quiz_id, selected_answers } = req.body;

    const quiz = await Quiz.findById(quiz_id).populate("material");

    if (!quiz) {
      return errorResponse(res, 404, "Kuis tidak ditemukan", []);
    }

    const graded = gradeSubmission(quiz, selected_answers);
    if (graded.error) {
      return errorResponse(res, 400, graded.error, []);
    }
    const { answers, totalCorrect, totalQuestions, score, earnedPoints, skillScores } = graded;

    const recommendation = getDecisionTreeRecommendation({
      score,
      vocabularyScore: skillScores.vocabularyScore,
      grammarScore: skillScores.grammarScore,
      readingScore: skillScores.readingScore,
      speakingScore: skillScores.speakingScore,
      listeningScore: skillScores.listeningScore,
      writingScore: skillScores.writingScore,
    });

    const result = await QuizResult.create({
      student: req.user.id, // dari token; siswa hanya mengirim quiz_id dan pilihan jawaban
      quiz: quiz._id,
      material: quiz.material._id,
      answers,
      total_questions: totalQuestions,
      total_correct: totalCorrect,
      score,
      earned_points: earnedPoints,
      vocabulary_score: skillScores.vocabularyScore,
      grammar_score: skillScores.grammarScore,
      reading_score: skillScores.readingScore,
      speaking_score: skillScores.speakingScore,
      listening_score: skillScores.listeningScore,
      writing_score: skillScores.writingScore,
      recommendation,
    });

    await result.populate([
      { path: "quiz" },
      { path: "material" },
      { path: "student", select: "full_name username email role" },
    ]);

    return successResponse(res, 201, "Hasil kuis berhasil disimpan", {
      result: resultForViewer(result, req.user),
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [
      error.message,
    ]);
  }
};

const getAllQuizResults = async (req, res) => {
  try {
    const results = await QuizResult.find()
      .populate("student", "full_name username email role")
      .populate("quiz")
      .populate("material")
      .sort({ createdAt: -1 });

    return successResponse(res, 200, "Daftar hasil kuis berhasil diambil", {
      results,
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [
      error.message,
    ]);
  }
};

const getStudentQuizResults = async (req, res) => {
  try {
    const { studentId } = req.params;

    const results = await QuizResult.find({ student: studentId })
      .populate("quiz")
      .populate("material")
      .sort({ createdAt: -1 });

    return successResponse(res, 200, "Hasil kuis siswa berhasil diambil", {
      results: results.map((result) => resultForViewer(result, req.user)),
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [
      error.message,
    ]);
  }
};

const getLatestStudentRecommendation = async (req, res) => {
  try {
    const { studentId } = req.params;

    const latestResult = await QuizResult.findOne({ student: studentId })
      .populate("quiz")
      .populate("material")
      .sort({ createdAt: -1 });

    if (!latestResult) {
      return errorResponse(res, 404, "Rekomendasi belum tersedia", []);
    }

    return successResponse(res, 200, "Rekomendasi terbaru berhasil diambil", {
      recommendation: latestResult.recommendation,
      latest_result: resultForViewer(latestResult, req.user),
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [
      error.message,
    ]);
  }
};

const submitRemedialResult = async (req, res) => {
  try {
    const { quiz_id, selected_answers, parent_result_id } = req.body;
    const studentId = req.user.id; // dari token, bukan dari body

    if (!parent_result_id) {
      return errorResponse(res, 400, "parent_result_id diperlukan untuk remedial", []);
    }

    const parentResult = await QuizResult.findById(parent_result_id);
    if (!parentResult) {
      return errorResponse(res, 404, "Hasil kuis sebelumnya tidak ditemukan", []);
    }

    if (parentResult.student.toString() !== studentId.toString()) {
      return errorResponse(res, 403, "Akses tidak diizinkan", []);
    }

    if (parentResult.recommendation.type !== "remedial") {
      return errorResponse(
        res,
        400,
        "Remedial hanya diizinkan jika rekomendasi sebelumnya adalah remedial",
        []
      );
    }

    // Trace up to the root (non-remedial) result
    let originalResult = parentResult;
    while (originalResult.is_remedial && originalResult.parent_result) {
      const parent = await QuizResult.findById(originalResult.parent_result);
      if (!parent) break;
      originalResult = parent;
    }

    const remedialCount = await QuizResult.countDocuments({
      parent_result: originalResult._id,
      is_remedial: true,
    });

    const quiz = await Quiz.findById(quiz_id).populate("material");
    if (!quiz) {
      return errorResponse(res, 404, "Kuis tidak ditemukan", []);
    }

    const graded = gradeSubmission(quiz, selected_answers);
    if (graded.error) {
      return errorResponse(res, 400, graded.error, []);
    }
    const { answers, totalCorrect, totalQuestions, score, earnedPoints, skillScores } = graded;

    const recommendation = getDecisionTreeRecommendation({
      score,
      vocabularyScore: skillScores.vocabularyScore,
      grammarScore: skillScores.grammarScore,
      readingScore: skillScores.readingScore,
      speakingScore: skillScores.speakingScore,
      listeningScore: skillScores.listeningScore,
      writingScore: skillScores.writingScore,
    });

    const result = await QuizResult.create({
      student: studentId,
      quiz: quiz._id,
      material: quiz.material._id,
      answers,
      total_questions: totalQuestions,
      total_correct: totalCorrect,
      score,
      earned_points: earnedPoints,
      vocabulary_score: skillScores.vocabularyScore,
      grammar_score: skillScores.grammarScore,
      reading_score: skillScores.readingScore,
      speaking_score: skillScores.speakingScore,
      listening_score: skillScores.listeningScore,
      writing_score: skillScores.writingScore,
      recommendation,
      is_remedial: true,
      remedial_attempt: remedialCount + 1,
      parent_result: originalResult._id,
    });

    await result.populate([
      { path: "quiz" },
      { path: "material" },
      { path: "student", select: "full_name username email role" },
      { path: "parent_result", select: "score recommendation createdAt" },
    ]);

    return successResponse(res, 201, "Hasil remedial berhasil disimpan", {
      result: resultForViewer(result, req.user),
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [error.message]);
  }
};

const getRemedialHistory = async (req, res) => {
  try {
    const { originalResultId } = req.params;

    if (!isValidObjectId(originalResultId)) {
      return errorResponse(res, 400, "ID hasil kuis tidak valid", []);
    }

    const original = await QuizResult.findById(originalResultId);
    if (!original) {
      return errorResponse(res, 404, "Hasil kuis tidak ditemukan", []);
    }

    // Siswa hanya boleh membaca hasil miliknya sendiri
    if (!canAccessStudent(req.user, original.student)) {
      return errorResponse(res, 403, "Akses tidak diizinkan", []);
    }

    const attempts = await QuizResult.find({
      parent_result: originalResultId,
      is_remedial: true,
    })
      .populate("quiz")
      .populate("material")
      .sort({ remedial_attempt: 1 });

    return successResponse(res, 200, "Riwayat remedial berhasil diambil", {
      original: resultForViewer(original, req.user),
      attempts: attempts.map((attempt) => resultForViewer(attempt, req.user)),
      total_attempts: attempts.length,
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [error.message]);
  }
};

const getStudentBadges = async (req, res) => {
  try {
    const { studentId } = req.params;

    const results = await QuizResult.find({
      student: studentId,
      "recommendation.is_high_achiever": true,
    })
      .populate("material", "title")
      .populate("quiz", "title")
      .sort({ createdAt: -1 });

    const badges = results.map((result) => ({
      material_title: result.material ? result.material.title : null,
      quiz_title: result.quiz ? result.quiz.title : null,
      score: result.score,
      earned_at: result.createdAt,
    }));

    return successResponse(res, 200, "Lencana siswa berhasil diambil", {
      badges,
      total_badges: badges.length,
    });
  } catch (error) {
    return errorResponse(res, 500, "Terjadi kesalahan server", [error.message]);
  }
};

module.exports = {
  submitQuizResult,
  getAllQuizResults,
  getStudentQuizResults,
  getLatestStudentRecommendation,
  submitRemedialResult,
  getRemedialHistory,
  getStudentBadges,
};