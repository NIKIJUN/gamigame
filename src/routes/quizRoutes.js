const express = require("express");
const router = express.Router();

const quizController = require("../controllers/quizController");
const { authenticate, optionalAuthenticate, requireRole } = require("../middleware/authMiddleware");

router.post("/", authenticate, requireRole("teacher"), quizController.createQuiz);
// Tanpa token: kuis tanpa kunci jawaban. Guru/kepala sekolah dengan token: lengkap.
router.get("/", optionalAuthenticate, quizController.getAllQuizzes);
router.get("/:id", optionalAuthenticate, quizController.getQuizById);
router.put("/:id", authenticate, requireRole("teacher"), quizController.updateQuiz);
router.delete("/:id", authenticate, requireRole("teacher"), quizController.deleteQuiz);

module.exports = router;