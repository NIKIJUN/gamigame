const express = require("express");
const router = express.Router();

const {
  getTreeStructure,
  getRecommendedMaterials,
  getStudentLearningPath,
  getClassAnalysis,
  analyzeStudentWeakness,
} = require("../controllers/recommendationController");
const {
  authenticate,
  requireRole,
  requireStudentAccess,
} = require("../middleware/authMiddleware");

// Decision tree structure (for teacher visualization)
router.get("/tree", getTreeStructure);

// Fetch actual Material docs matching a QuizResult's recommendation.
// Berbasis ID hasil: pemilik hasil dicek di controller.
router.get("/materials/:resultId", authenticate, getRecommendedMaterials);

// Student-facing: full learning path (latest result + next materials + history)
router.get(
  "/student/:studentId/learning-path",
  authenticate,
  requireStudentAccess,
  getStudentLearningPath
);

// Student-facing: deep skill weakness analysis over time
router.get(
  "/student/:studentId/weakness",
  authenticate,
  requireStudentAccess,
  analyzeStudentWeakness
);

// Teacher-facing: class-wide aggregation (?material_id=... optional filter)
router.get(
  "/class-analysis",
  authenticate,
  requireRole("teacher", "principal"),
  getClassAnalysis
);

module.exports = router;
