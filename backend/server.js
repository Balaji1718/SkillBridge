import dotenv from "dotenv";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import emailService from "./services/emailService.js";
import sendGroqChat from "./services/groqService.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const app = express();
const port = process.env.PORT || 3001;

// Build allowed CORS origins from env (supports comma-separated ALLOWED_ORIGINS and FRONTEND_URL)
function getAllowedOrigins() {
  const configured = [
    ...(process.env.ALLOWED_ORIGINS || "").split(","),
    ...(process.env.FRONTEND_URL || "").split(","),
  ]
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  if (process.env.VERCEL_URL) {
    configured.push(`https://${process.env.VERCEL_URL}`);
  }

  // Always allow local dev origins outside production unless explicitly restricted
  if (!process.env.VERCEL || process.env.NODE_ENV !== "production") {
    configured.push("http://localhost:8080", "http://localhost:5173");
  }

  return new Set(configured);
}

// CORS Middleware
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const allowedOrigins = getAllowedOrigins();
  const normalizedOrigin = origin ? origin.replace(/\/+$/, "") : "";

  res.header("Vary", "Origin");
  if (normalizedOrigin && allowedOrigins.has(normalizedOrigin)) {
    res.header("Access-Control-Allow-Origin", origin);
  }
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
  res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

app.use(express.json());

async function handleEmailSend(res, type, payload) {
  // On Vercel serverless, await before responding so the function does not freeze mid-send
  if (process.env.VERCEL) {
    try {
      const result = await emailService.sendTemplate(type, payload);
      return res.status(202).json({
        status: result?.skipped ? "skipped" : result?.dedupped ? "dedupped" : "sent",
      });
    } catch (e) {
      console.error(`Email send error (${type}):`, e);
      return res.status(500).json({ error: "Failed to send email" });
    }
  }

  // Local / traditional Node server: non-blocking fire-and-forget
  emailService.sendTemplate(type, payload).catch((e) => console.error(e));
  return res.status(202).json({ status: "scheduled" });
}

// Minimal endpoints for triggering emails (returns 202)
app.post("/api/email/welcome", async (req, res) => {
  const { email, name, uid } = req.body;
  if (!email) return res.status(400).json({ error: "email required" });
  return handleEmailSend(res, "welcome", { to: email, eventId: uid, vars: { name } });
});

app.post("/api/email/match-accepted", async (req, res) => {
  const { email, name, partnerName, skill, eventId } = req.body;
  if (!email) return res.status(400).json({ error: "email required" });
  return handleEmailSend(res, "match_accepted", { to: email, eventId, vars: { name, partnerName, skill } });
});

app.post("/api/email/review-received", async (req, res) => {
  const { email, name, reviewerName, rating, comment, eventId } = req.body;
  if (!email) return res.status(400).json({ error: "email required" });
  return handleEmailSend(res, "review_received", { to: email, eventId, vars: { name, reviewerName, rating, comment } });
});

app.post("/api/email/request-completed", async (req, res) => {
  const { email, name, title, eventId } = req.body;
  if (!email) return res.status(400).json({ error: "email required" });
  return handleEmailSend(res, "request_completed", { to: email, eventId, vars: { name, title } });
});

app.post("/api/groq", async (req, res) => {
  const { messages, options } = req.body;
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: "messages array is required" });
  }

  try {
    const content = await sendGroqChat(messages, options);
    res.json({ content });
  } catch (error) {
    console.error("Groq proxy error:", error);
    res.status(500).json({ error: error.message || "Failed to communicate with Groq" });
  }
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "SkillBridge backend" });
});

const isMainModule = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (!process.env.VERCEL && isMainModule) {
  app.listen(port, () => {
    console.log(`SkillBridge backend listening on http://localhost:${port}`);
  });
}

export default app;
