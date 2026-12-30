import { test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { healthRoutes } from "../app/routes/healthRoute.js";

const get = async (path, authenticate) => {
  const app = express();
  app.use(healthRoutes({ authenticate }));
  const server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`);
    return [response.status, await response.json()];
  } finally {
    server.close();
  }
};

const up = async () => {};
const down = async () => {
  throw new Error("secret connection detail");
};

test("healthz reports the version when the database answers", async () => {
  process.env.GIT_SHA = "abc123";
  assert.deepEqual(await get("/healthz", up), [200, { status: "ok", sha: "abc123" }]);
});

test("healthz is 503 without leaking the error when the database is down", async () => {
  assert.deepEqual(await get("/healthz", down), [503, { status: "unavailable" }]);
});

test("livez stays 200 while the database is down", async () => {
  assert.deepEqual(await get("/livez", down), [200, { status: "ok" }]);
});
