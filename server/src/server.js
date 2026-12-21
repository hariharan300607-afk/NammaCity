const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const { validateEnvironment } = require("./config/environment");
const connectDB = require("./config/db");

const startServer = async () => {
  const { port } = validateEnvironment();
  const app = require("./app");
  await connectDB();

  app.listen(port, () => {
    console.log(`NammaCity server running on port ${port}`);
  });
};

startServer().catch((error) => {
  console.error("Server startup failed:", error.message);
  process.exitCode = 1;
});