const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const morgan = require("morgan");
const error = require("./src/middleware/errorMiddleware");
const userRouter = require("./src/router/userRoute");
const songRouter = require("./src/router/songRoute");
const AppError = require("./src/utils/AppError");

const app = express();

app.use(helmet());

if (process.env.NODE_ENV === "development") {
  app.use(morgan("dev"));
}

const limiter = rateLimit({
  max: 100,
  windowMs: 1000 * 60 * 60,
  message: "too many request, please try again after an hour",
});

app.use("/api", limiter);
app.use(express.json({ limit: "100kb" }));

app.use("/api/v1/user", userRouter);
app.use("/api/v1/songs", songRouter);

app.all("*", (req, res, next) => {
  next(new AppError(`page not found ${req.originalUrl}`));
});

app.use(error);

module.exports = app;
