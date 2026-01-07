const jwt = require("jsonwebtoken");
const User = require("../model/UserModel");
const tokens = require("../utils/token");
const AppError = require("../utils/AppError");

exports.rotateTokens = async (req, res, next) => {
  try {
    const accessToken = req.cookies.accessToken;

    if (!accessToken) {
      return next(new AppError("access token not found", 401));
    }

    const decoded = jwt.verify(accessToken, process.env.ACCESS_TOKEN_SECRET);

    const expirationThreshold = 5 * 60;
    const timeToExpiration = decoded.exp - Math.floor(Date.now() / 1000);

    if (timeToExpiration < expirationThreshold) {
      const user = await User.findById(decoded.id);

      if (!user) {
        return next(new AppError("user not found", 404));
      }

      const newAccessToken = tokens.generateAccessToken(user);

      const accessTokenCookieOptions = {
        httpOnly: true,
        maxAge: 30 * 60 * 1000,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
      };

      res.cookie("accessToken", newAccessToken, accessTokenCookieOptions);

      const newRefreshToken = tokens.generateRefreshToken(user);

      const refreshTokenCookieOptions = {
        httpOnly: true,
        maxAge: 30 * 24 * 60 * 60 * 1000,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
      };

      res.cookie("refreshToken", newRefreshToken, refreshTokenCookieOptions);
    }
  } catch (error) {
    console.error("Token verification error:", error.message);
  }

  next();
};
