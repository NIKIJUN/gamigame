const express = require("express");
const router = express.Router();

const {
  getTreeStructure,
  getRecommendedMaterials,
  getStudentLearningPath,
  getClassAnalysis,
  analyzeStudentWeakness,
} = require("../controllers/recommendationController");

// Decision tree structure (for teacher visualization)
router.get("/tree", getTreeStructure);

// Fetch actual Material docs matching a QuizResult's recommendation
router.get("/materials/:resultId", getRecommendedMaterials);

// Student-facing: full learning path (latest result + next materials + history)
router.get("/student/:studentId/learning-path", getStudentLearningPath);

// Student-facing: deep skill weakness analysis over time
router.get("/student/:studentId/weakness", analyzeStudentWeakness);

// Teacher-facing: class-wide aggregation (?material_id=... optional filter)
router.get("/class-analysis", getClassAnalysis);

module.exports = router;
