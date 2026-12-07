
const parseOrganizationFormData = (req, res, next) => {
  try {
    const addressFields = [
      "street",
      "city",
      "district",
      "state",
      "country",
      "postalCode",
    ];

    const hasDottedAddress = addressFields.some(
      (field) =>
        req.body[`address.${field}`] !== undefined
    );

    if (hasDottedAddress) {
      req.body.address = {};

      addressFields.forEach((field) => {
        const key = `address.${field}`;

        if (req.body[key] !== undefined) {
          req.body.address[field] = req.body[key];
          delete req.body[key];
        }
      });
    }

    // Support JSON string address too
    if (typeof req.body.address === "string") {
      try {
        req.body.address = JSON.parse(req.body.address);
      } catch (error) {
        return res.status(400).json({
          status: false,
          message: "Invalid address JSON format",
        });
      }
    }

    next();
  } catch (error) {
    console.error("Organization form parser error:", error);

    return res.status(400).json({
      status: false,
      message: "Invalid organization form data",
      error: error.message,
    });
  }
};

module.exports = parseOrganizationFormData;
