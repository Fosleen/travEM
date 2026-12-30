import { test } from "node:test";
import assert from "node:assert/strict";
import { runtimeConfig } from "../app/config/runtime.js";

test("without new settings the app behaves as before", () => {
  const config = runtimeConfig({ PORT: "25060", NODE_ENV: "production" });
  assert.equal(config.apiPort, "25060");
  assert.equal(config.redisUrl, "redis://localhost:6379");
  assert.equal(config.backgroundJobs, true);
  assert.equal(config.trustProxy, false);
  assert.ok(config.corsOrigins.includes("https://putujemstravem.com"));
  assert.ok(config.corsOrigins.includes("https://www.putujemstravem.com"));
});

test("new settings override the defaults", () => {
  const config = runtimeConfig({
    PORT: "3306",
    API_PORT: "8080",
    REDIS_URL: "redis://redis:6379",
    BACKGROUND_JOBS_ENABLED: "false",
    TRUST_PROXY: "1",
    CORS_ORIGINS: "https://staging.example.com, https://example.com",
  });
  assert.equal(config.apiPort, "8080");
  assert.equal(config.redisUrl, "redis://redis:6379");
  assert.equal(config.backgroundJobs, false);
  assert.equal(config.trustProxy, true);
  assert.deepEqual(config.corsOrigins, [
    "https://staging.example.com",
    "https://example.com",
  ]);
});

test("API docs are hidden only in production", () => {
  assert.equal(runtimeConfig({ NODE_ENV: "production" }).docs, false);
  assert.equal(runtimeConfig({}).docs, true);
});
