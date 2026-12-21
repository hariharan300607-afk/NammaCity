const mongoose = require("mongoose");
const Department = require("../models/Department");
const Category = require("../models/Category");

const initialDepartments = [
  ["Roads and Infrastructure", "ROADS"],
  ["Waste Management", "WASTE"],
  ["Water Supply", "WATER"],
  ["Drainage and Sewage", "DRAIN"],
  ["Streetlights", "LIGHTS"],
  ["Parks and Public Spaces", "PARKS"]
];

const initialCategories = [
  ["Roads and footpaths", "ROADS"],
  ["Waste and cleanliness", "WASTE"],
  ["Water supply", "WATER"],
  ["Drainage and sewage", "DRAIN"],
  ["Streetlights", "LIGHTS"],
  ["Parks and public spaces", "PARKS"],
  ["Other civic issue", null]
];

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    await Department.bulkWrite(
      initialDepartments.map(([name, code]) => ({
        updateOne: { filter: { code }, update: { $setOnInsert: { name, code } }, upsert: true }
      }))
    );
    const departments = await Department.find().select("_id code").lean();
    const departmentIds = new Map(departments.map((department) => [department.code, department._id]));
    await Category.bulkWrite(
      initialCategories.map(([name, code]) => ({
        updateOne: {
          filter: { name },
          update: { $setOnInsert: { name, department: code ? departmentIds.get(code) : null } },
          upsert: true
        }
      }))
    );
    console.log("MongoDB connected successfully!");
    console.log("Database:", mongoose.connection.name);
  } catch (error) {
    console.error(`MongoDB connection failed (${error.name || "DatabaseError"}).`);
    process.exit(1);
  }
};

module.exports = connectDB;