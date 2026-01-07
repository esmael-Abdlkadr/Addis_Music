const User = require("../model/UserModel");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/AsyncHandler");
const jwtToken = require("../utils/jwt");
const tokens = require("../utils/token");
const { promisify } = require("util");
const jwt = require("jsonwebtoken");

exports.generateOTP = () => {
  return Math.floor(100_000 + Math.random() * 900_000).toString();
};

exports.signUp = asyncHandler(async (req, res, next) => {
  const { firstName, lastName, email, password, passwordConfirm, role } =
    req.body;

  const userExist = await User.findOne({ email });

  if (userExist) {
    return next(new AppError("User with this email already exists.", 400));
  }

  const newUser = await User.create({
    firstName,
    lastName,
    email,
    password,
    passwordConfirm,
    role,
  });

  jwtToken.createSendToken(newUser, 201, res);
});

exports.logIn = asyncHandler(async (req, res, next) => {
  const { emailOrPhone, password } = req.body;

  if (!emailOrPhone || !password) {
    return next(
      new AppError("Email or phone number and password are required.", 400)
    );
  }

  const user = await User.findOne({
    $or: [{ email: emailOrPhone }, { phone: emailOrPhone }],
  }).select("+password");

  if (!user) {
    return next(new AppError("User not found.", 404));
  }

  const isPasswordValid = await user.comparePassword(password, user.password);

  if (!isPasswordValid) {
    return next(
      new AppError("Invalid credentials. Please provide correct information.", 401)
    );
  }

  jwtToken.createSendToken(user, 200, res);
});

exports.authorizeMe = asyncHandler(async (req, res, next) => {
  let token;
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    token = req.headers.authorization.split(" ")[1];
  } else if (req.cookies.accessToken) {
    token = req.cookies.accessToken;
  }

  if (!token) {
    return next(
      new AppError("you are not logged in please login to get access", 401)
    );
  }

  const decoded = await promisify(jwt.verify)(
    token,
    process.env.ACCESS_TOKEN_SECRET
  );

  const currentUser = await User.findById(decoded.user);
  if (!currentUser) {
    return next(new AppError("Unauthorized - Invalid user", 401));
  }

  req.user = currentUser;
  next();
});

exports.restrictTo = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return next(
        new AppError("you do not have permission to perform this action", 403)
      );
    }
    next();
  };
};

exports.getRefreshToken = asyncHandler(async (req, res, next) => {
  const refreshToken = req.cookies.refreshToken;

  if (!refreshToken) {
    return next(new AppError("please provide a refresh token", 400));
  }

  const decoded = tokens.verifyRefreshToken(refreshToken);

  const currentUser = await User.findById(decoded.user);

  if (!currentUser) {
    return next(
      new AppError("the user belonging to this token does not exist", 401)
    );
  }

  if (currentUser.refreshToken !== refreshToken) {
    return next(new AppError("Invalid refresh token", 401));
  }

  const accessToken = tokens.generateAccessToken(currentUser);

  res.cookie("accessToken", accessToken, {
    httpOnly: true,
    maxAge: 30 * 60 * 1000,
    secure: process.env.NODE_ENV === "production",
  });

  res.status(200).json({
    status: "success",
    accessToken,
  });
});

exports.logOut = asyncHandler(async (req, res, next) => {
  const user = req.user;

  if (!user) {
    return next(
      new AppError("You are not logged in. Please login to get access.", 401)
    );
  }

  res.clearCookie("accessToken");

  res.status(200).json({
    status: "success",
    data: {
      message: "Logout successful.",
    },
  });
});
