import express from "express";
import cors from "cors";
import helmet from "helmet";
import { requireUserAuth } from "./middleware/auth.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import resourceRoutes from "./routes/resourceRoutes.js";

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

// Return the verified user identity.
app.get("/api/auth/me", requireUserAuth, (req, res) => {
  return res.status(200).json({
    success: true,
    userId: req.userId,
  });
});

app.use("/api/resources", resourceRoutes);
app.use("/api/dashboard", dashboardRoutes);

// Handle unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Return safe JSON for authentication and unexpected errors.
app.use((error, _req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const status = error.status || error.statusCode;

  if (status === 401 || error.name === "UnauthorizedError") {
    res.set("WWW-Authenticate", 'Bearer realm="api"');
    return res.status(401).json({
      success: false,
      message: "Invalid or missing access token",
    });
  }

  const safeResponses = {
    400: "Bad request",
    403: "Forbidden",
    413: "Payload too large",
  };

  if (safeResponses[status]) {
    return res.status(status).json({
      success: false,
      message: safeResponses[status],
    });
  }

  return res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

export default app;
