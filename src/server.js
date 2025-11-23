// server.js — entry point
import express from "express";
import cors from "cors";
import session from "express-session";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

import authRoutes from "./routes/auth.js";
import derivRoutes from "./routes/deriv.js";
import tradeRoutes from "./routes/trade.js";
import { startDerivWs, getDashboardData } from "../src/service/derivWs.js";
import startKeepAlive from "./utils/keepAlive.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

// Simple in-memory session (demo); use a proper session store in prod
app.use(session({
  secret: process.env.SESSION_SECRET || "dev",
  resave: false,
  saveUninitialized: true
}));

// Serve frontend
app.use(express.static(path.join(__dirname, "public")));

// API routes
app.use("/auth", authRoutes);
app.use("/api/deriv", derivRoutes);
app.use("/api/trade", tradeRoutes);

// SSE endpoint for live dashboard data
app.get("/stream-dashboard", (req, res) => {
  res.writeHead(200, {
    Connection: "keep-alive",
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache"
  });

  const send = () => res.write(`data: ${JSON.stringify(getDashboardData())}\n\n`);
  // initial send + interval
  send();
  const interval = setInterval(send, 1000);

  req.on("close", () => clearInterval(interval));
});
 
// Start keep-alive cron
startKeepAlive();

const PORT = process.env.PORT || 5000;
app.listen(PORT, async () => {
  console.log(`Server running on http://localhost:${PORT}`);
  await startDerivWs(); // start persistent WS connection
});

