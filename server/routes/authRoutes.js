const express = require("express");
const { body } = require("express-validator");
const authController = require("../controllers/authController");
const { requireAuth } = require("../middleware/auth");
const { authLimiter } = require("../middleware/rateLimiters");
const { handleValidationErrors } = require("../middleware/validate");

const router = express.Router();

router.post(
  "/register",
  authLimiter,
  [
    body("name")
      .trim()
      .isLength({ min: 2, max: 100 })
      .withMessage("Name must be between 2 and 100 characters"),
    body("email")
      .trim()
      .isEmail()
      .withMessage("Valid email address is required")
      .isLength({ max: 254 }),
    body("password")
      .isString()
      .isLength({ min: 8, max: 128 })
      .withMessage("Password must be between 8 and 128 characters")
      .matches(/^(?=.*[A-Za-z])(?=.*\d).+$/)
      .withMessage("Password must include at least one letter and one number"),
  ],
  handleValidationErrors,
  authController.register,
);

router.post(
  "/login",
  authLimiter,
  [
    body("email").trim().isEmail().withMessage("Valid email is required"),
    body("password").isString().notEmpty().withMessage("Password is required"),
  ],
  handleValidationErrors,
  authController.login,
);

router.post("/logout", requireAuth, authController.logout);

router.get("/me", requireAuth, authController.me);

module.exports = router;
