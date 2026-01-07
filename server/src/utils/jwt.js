const token = require("./token");

exports.createSendToken = (user, statusCode, res) => {
  const accessToken = token.generateAccessToken(user._id);

  const accessTokenCookieOptions = {
    expires: new Date(
      Date.now() + process.env.JWT_COOKIE_EXPIRES * 24 * 60 * 60 * 1000
    ),
    httpOnly: true,
    sameSite: "strict",
  };

  if (process.env.NODE_ENV === "production") {
    accessTokenCookieOptions.secure = true;
  }

  res.cookie("accessToken", accessToken, accessTokenCookieOptions);

  const refreshToken = token.generateRefreshToken(user._id);

  const refreshTokenCookieOptions = {
    expires: new Date(
      Date.now() + process.env.REFRESH_TOKEN_COOKIE_EXPIRES * 24 * 60 * 60 * 1000
    ),
    httpOnly: true,
    sameSite: "strict",
  };

  if (process.env.NODE_ENV === "production") {
    refreshTokenCookieOptions.secure = true;
  }

  res.cookie("refreshToken", refreshToken, refreshTokenCookieOptions);

  user.password = undefined;

  res.status(statusCode).json({
    status: "success",
    token: accessToken,
    data: { user },
  });
};
