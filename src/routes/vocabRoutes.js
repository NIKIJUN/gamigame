const express = require("express");
const router = express.Router();

const vocabController = require("../controllers/vocabController");
const { authenticate, requireRole, requireStudentAccess } = require("../middleware/authMiddleware");

router.get("/materials/:materialId/vocab", vocabController.getVocabByMaterial);
router.post(
  "/materials/:materialId/vocab",
  authenticate,
  requireRole("teacher"),
  vocabController.createVocabItem
);
router.delete(
  "/vocab/:vocabItemId",
  authenticate,
  requireRole("teacher"),
  vocabController.deleteVocabItem
);
router.get(
  "/students/:studentId/vocab-review",
  authenticate,
  requireStudentAccess,
  vocabController.getVocabReview
);
router.get(
  "/students/:studentId/vocab-boxes",
  authenticate,
  requireStudentAccess,
  vocabController.getVocabBoxCounts
);
// Pemilik progres diambil dari token, bukan dari body
router.post(
  "/vocab-progress/answer",
  authenticate,
  requireRole("student"),
  vocabController.submitVocabAnswer
);

module.exports = router;
