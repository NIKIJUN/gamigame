const express = require("express");
const router = express.Router();

const materialController = require("../controllers/materialController");
const { authenticate, requireRole } = require("../middleware/authMiddleware");

router.post("/", authenticate, requireRole("teacher"), materialController.createMaterial);
router.get("/", materialController.getAllMaterials);
router.get("/:id", materialController.getMaterialById);
router.put("/:id", authenticate, requireRole("teacher"), materialController.updateMaterial);
router.delete("/:id", authenticate, requireRole("teacher"), materialController.deleteMaterial);

module.exports = router;