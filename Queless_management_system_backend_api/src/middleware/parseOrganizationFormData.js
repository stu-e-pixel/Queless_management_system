const parseOrganizationFormData = (req, res, next) => {
  try {
    if (
      req.body["address.street"] ||
      req.body["address.city"] ||
      req.body["address.state"] ||
      req.body["address.country"] ||
      req.body["address.postalCode"]
    ) {
      req.body.address = {
        street: req.body["address.street"],
        city: req.body["address.city"],
        state: req.body["address.state"],
        country: req.body["address.country"],
        postalCode: req.body["address.postalCode"],
      };

      // Remove dotted keys
      delete req.body["address.street"];
      delete req.body["address.city"];
      delete req.body["address.state"];
      delete req.body["address.country"];
      delete req.body["address.postalCode"];
    }

    next();
  } catch (error) {
    return res.status(400).json({
      status: false,
      message: "Invalid organization form data",
    });
  }
};

module.exports = parseOrganizationFormData;