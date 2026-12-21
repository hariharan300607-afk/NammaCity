const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },

    password: {
      type: String,
      required: true,
      minlength: 8,
      validate: {
        validator: (value) => Buffer.byteLength(value, "utf8") <= 72,
        message: "Password must not exceed 72 UTF-8 bytes."
      },
      select: false
    },

    phone: {
      type: String,
      trim: true
    },

    role: {
      type: String,
      enum: ["citizen", "official", "admin"],
      default: "citizen"
    },

    status: {
      type: String,
      enum: ["active", "suspended"],
      default: "active"
    },

    tokenVersion: {
      type: Number,
      min: 0,
      default: 0
    },

    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Department"
    }
  },
  {
    timestamps: true
  }
);

// Hash password before saving
userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;

  this.password = await bcrypt.hash(this.password, 12);
});

// Compare entered password with hashed password
userSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model("User", userSchema);

module.exports = User;