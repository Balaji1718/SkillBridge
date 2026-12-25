import test from "node:test";
import assert from "node:assert/strict";
import app from "../server.js";

async function withServer(fn) {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });
  try {
    const { port } = server.address();
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test("GET /health returns 200 ok", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, "ok");
    assert.equal(body.service, "SkillBridge backend");
  });
});

test("POST /api/email/welcome requires email", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/email/welcome`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Test" }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error, "email required");
  });
});

test("POST /api/groq requires messages array", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/groq`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error, "messages array is required");
  });
});

test("OPTIONS /health returns 200 for CORS preflight", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/health`, { method: "OPTIONS" });
    assert.equal(res.status, 200);
  });
});
