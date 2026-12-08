const express = require("express");
const router = express.Router();

const quizResultController = require("../controllers/quizResultController");
const {
  authenticate,
  requireRole,
  requireStudentAccess,
} = require("../middleware/authMiddleware");

// Hanya siswa yang mengerjakan kuis; skor dihitung server dari pilihan jawaban
router.post("/", authenticate, requireRole("student"), quizResultController.submitQuizResult);
router.post(
  "/remedial",
  authenticate,
  requireRole("student"),
  quizResultController.submitRemedialResult
);

// Semua hasil semua siswa: hanya guru dan kepala sekolah
router.get(
  "/",
  authenticate,
  requireRole("teacher", "principal"),
  quizResultController.getAllQuizResults
);

router.get(
  "/student/:studentId",
  authenticate,
  requireStudentAccess,
  quizResultController.getStudentQuizResults
);
router.get(
  "/student/:studentId/recommendation/latest",
  authenticate,
  requireStudentAccess,
  quizResultController.getLatestStudentRecommendation
);
router.get(
  "/student/:studentId/badges",
  authenticate,
  requireStudentAccess,
  quizResultController.getStudentBadges
);

// Berbasis ID hasil: pemilik hasil dicek di controller
router.get(
  "/remedial/:originalResultId",
  authenticate,
  quizResultController.getRemedialHistory
);

module.exports = router;
