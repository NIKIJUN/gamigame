const express = require("express");
const router = express.Router();

const quizResultController = require("../controllers/quizResultController");
const { authenticate } = require("../middleware/authMiddleware");

router.post("/", authenticate, quizResultController.submitQuizResult);
router.post("/remedial", authenticate, quizResultController.submitRemedialResult);
router.get("/", quizResultController.getAllQuizResults);
router.get("/student/:studentId", quizResultController.getStudentQuizResults);
router.get(
  "/student/:studentId/recommendation/latest",
  quizResultController.getLatestStudentRecommendation
);
router.get("/student/:studentId/badges", quizResultController.getStudentBadges);
router.get("/remedial/:originalResultId", quizResultController.getRemedialHistory);

module.exports = router;