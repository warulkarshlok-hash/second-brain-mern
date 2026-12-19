import "dotenv/config";
import app from "./app.js";
import { connectDatabase } from "./config/db.js";

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDatabase();
    console.log("MongoDB connected successfully");
  } catch (error) {
    const message =
      error.message === "MONGODB_URI is not configured"
        ? "MONGODB_URI is not configured"
        : "Unable to connect to MongoDB";

    console.error(`Database error: ${message}`);
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    console.log(`Second Brain API running on port ${PORT}`);
  });

  server.on("error", () => {
    console.error("Unable to start the HTTP server");
    process.exit(1);
  });
}

startServer();
