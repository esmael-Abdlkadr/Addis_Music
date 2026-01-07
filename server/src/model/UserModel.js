const mongoose = require("mongoose");
const validator = require("validator");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const { Schema, model } = mongoose;

const userSchema = new Schema(
  {
    firstName: {
      type: String,
      required: [true, "firstName required"],
      trim: true,
    },
    lastName: {
      type: String,
      required: [true, "lastName required"],
      trim: true,
    },
    photo: {
      type: String,
      default: "img.jpg",
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      validate: [validator.isEmail, "invalid email address"],
    },
    phone: {
      type: String,
      trim: true,
      sparse: true,
    },
    password: {
      type: String,
      required: [
        function () {
          return this.New || this.isModified("password");
        },
        "password required",
      ],
      minLength: [8, "password too short"],
      select: false,
    },
    passwordConfirm: {
      type: String,
      required: [
        function () {
          return this.isModified("password");
        },
        "password should be confirmed",
      ],
      validate: {
        validator: function (el) {
          return !this.isNew || el === this.password;
        },
        message: "password do not match",
      },
    },
    role: {
      type: String,
      default: "user",
      enum: ["user", "admin"],
    },
    passwordChangedAt: Date,
    passwordResetToken: String,
    passwordResetExpires: Date,
    active: {
      type: Boolean,
      default: true,
      select: false,
    },
  },
  { timestamps: true }
);

userSchema.pre("save", async function (next) {
  if (!this.isModified("password")) return next();

  try {
    this.password = await bcrypt.hash(this.password, 12);
    this.passwordConfirm = undefined;
  } catch (err) {
    return next(err);
  }
});

userSchema.methods.comparePassword = async function (
  candidatePassword,
  userPassword
) {
  return await bcrypt.compare(candidatePassword, userPassword);
};

userSchema.methods.createPasswordResetGenerator = async function () {
  const resetToken = crypto.randomBytes(32).toString("hex");
  this.passwordResetToken = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");
  this.passwordResetExpires = Date.now() + 30 * 60 * 1000;
  return resetToken;
};

const User = model("User", userSchema);

module.exports = User;
