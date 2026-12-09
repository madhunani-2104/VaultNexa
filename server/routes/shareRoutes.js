const express = require("express");
const shareController = require("../controllers/shareController");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

router.use(requireAuth);

router.post("/:shareId/revoke", shareController.revokeShare);
router.delete("/:shareId", shareController.revokeShare);

module.exports = router;
