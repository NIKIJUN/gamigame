const express = require("express");
const router = express.Router();

const vocabController = require("../controllers/vocabController");
const { authenticate, requireRole } = require("../middleware/authMiddleware");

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
router.get("/students/:studentId/vocab-review", vocabController.getVocabReview);
router.post("/vocab-progress/answer", vocabController.submitVocabAnswer);

module.exports = router;
