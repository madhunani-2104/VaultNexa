const express = require("express");
const multer = require("multer");
const { body } = require("express-validator");
const documentController = require("../controllers/documentController");
const shareController = require("../controllers/shareController");
const { requireAuth } = require("../middleware/auth");
const { handleValidationErrors } = require("../middleware/validate");
const { MAX_FILE_SIZE_BYTES } = require("../utils/fileValidation");

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
});

function handleUploadMiddleware(req, res, next) {
  upload.single("file")(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          error: `File exceeds maximum allowed size of ${MAX_FILE_SIZE_BYTES / (1024 * 1024)} MB`,
        });
      }
      return res.status(400).json({ error: err.message });
    }
    if (err) {
      return next(err);
    }
    return next();
  });
}

router.use(requireAuth);

router.get("/dashboard/stats", documentController.getDashboardStats);
router.get("/", documentController.listMyDocuments);
router.get("/shared", documentController.listSharedWithMe);

router.post("/", handleUploadMiddleware, documentController.uploadDocument);

router.get("/:id", documentController.getDocumentMetadata);
router.get("/:id/view", documentController.viewDocument);
router.get("/:id/download", documentController.downloadDocument);
router.delete("/:id", documentController.deleteDocument);

router.get("/:id/shares", shareController.listDocumentShares);
router.post(
  "/:id/shares",
  [
    body("recipientEmail")
      .trim()
      .isEmail()
      .withMessage("Valid recipient email is required"),
    body("permission")
      .trim()
      .toUpperCase()
      .isIn(["VIEW", "DOWNLOAD"])
      .withMessage("Permission must be VIEW or DOWNLOAD"),
  ],
  handleValidationErrors,
  shareController.shareDocument,
);
router.delete("/:id/shares/:shareId", shareController.revokeShare);

module.exports = router;
