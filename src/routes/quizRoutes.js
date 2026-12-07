const express = require("express");
const router = express.Router();

const quizController = require("../controllers/quizController");
const { authenticate, requireRole } = require("../middleware/authMiddleware");

router.post("/", authenticate, requireRole("teacher"), quizController.createQuiz);
router.get("/", quizController.getAllQuizzes);
router.get("/:id", quizController.getQuizById);
router.put("/:id", authenticate, requireRole("teacher"), quizController.updateQuiz);
router.delete("/:id", authenticate, requireRole("teacher"), quizController.deleteQuiz);

module.exports = router;