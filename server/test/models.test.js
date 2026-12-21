const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const Complaint = require("../src/models/Complaint");
const User = require("../src/models/User");
const { imageExtension } = require("../src/utils/upload");

test("complaints receive a public reference when validated", async () => {
  const complaint = new Complaint({
    title: "Damaged footpath",
    description: "The pavement is broken near the bus stop.",
    category: "Roads and footpaths",
    location: { address: "Indiranagar, Bengaluru" },
    citizen: new mongoose.Types.ObjectId()
  });

  await complaint.validate();
  assert.match(complaint.reference, /^NC-\d{8}-[A-F0-9]{6}$/);
});

test("complaint coordinates reject values outside latitude bounds", async () => {
  const complaint = new Complaint({
    title: "Damaged footpath",
    description: "The pavement is broken near the bus stop.",
    category: "Roads and footpaths",
    location: { address: "Indiranagar, Bengaluru", latitude: 91, longitude: 77 },
    citizen: new mongoose.Types.ObjectId()
  });

  await assert.rejects(complaint.validate(), (error) => error.name === "ValidationError");
});

test("user passwords enforce minimum length and bcrypt byte limits", async () => {
  const shortPassword = new User({
    name: "Test citizen",
    email: "short@example.test",
    password: "short7"
  });
  await assert.rejects(shortPassword.validate(), (error) => error.name === "ValidationError");

  const oversizedPassword = new User({
    name: "Test citizen",
    email: "long@example.test",
    password: "a".repeat(73)
  });
  await assert.rejects(oversizedPassword.validate(), (error) =>
    error.name === "ValidationError" && error.errors.password.message.includes("72 UTF-8 bytes")
  );
});

test("image upload validation recognizes image signatures, not just filenames", () => {
  assert.equal(imageExtension(Buffer.from([0xff, 0xd8, 0xff, 0x00])), ".jpg");
  assert.equal(imageExtension(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), ".png");
  assert.equal(imageExtension(Buffer.from("RIFF0000WEBP")), ".webp");
  assert.equal(imageExtension(Buffer.from("not an image")), null);
});
