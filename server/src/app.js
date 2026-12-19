import express from "express";
import cors from "cors";
import helmet from "helmet";

const app = express();

// Configure HTTP security headers
app.use(helmet());

// Allow requests from the configured frontend
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  }),
);

// Parse incoming JSON requests
app.use(express.json({ limit: "1mb" }));

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Second Brain API is running",
  });
});

// Handle unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

export default app;
