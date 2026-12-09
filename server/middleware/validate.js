const { validationResult } = require("express-validator");

function handleValidationErrors(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const first = result.array({ onlyFirstError: true })[0];
    return res.status(400).json({
      error: first.msg || "Validation failed",
      details: result.array({ onlyFirstError: true }).map((item) => ({
        field: item.path,
        message: item.msg,
      })),
    });
  }
  return next();
}

module.exports = {
  handleValidationErrors,
};
