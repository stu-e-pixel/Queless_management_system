
const jwt = require("jsonwebtoken");

const genarateAccessToken = (payload) => {
  return jwt.sign(
    {
      ...payload,
      type: "access",
    },
    process.env.JWT_ACCESS_SECRET,
    {
      expiresIn: "1d",
    }
  );
};

const genarateRefreshToken = (payload) => {
  return jwt.sign(
    {
      ...payload,
      type: "refresh",
    },
    process.env.JWT_REFRESH_SECRET,
    {
      expiresIn: "7d",
    }
  );
};

module.exports = {
  genarateAccessToken,
  genarateRefreshToken,
};
