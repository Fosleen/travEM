import { test, mock, before, after } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { forwardAsyncErrors } from "../app/utils/forwardAsyncErrors.js";

const at = (file) => new URL(file, import.meta.url).href;
// What the real service returns when the database query fails.
mock.module(at("../app/services/placeService.js"), {
  defaultExport: { getPlaces: async () => [] },
});
mock.module(at("../app/services/videoService.js"), { defaultExport: {} });
const { default: places } = await import("../app/controllers/placeController.js");

const fail = async () => {
  throw new Error("secret detail");
};
const pass = (req, res, next) => next();

const nested = express.Router();
nested.get("/handler", fail);
nested.get("/middleware", [pass, fail], (req, res) => res.sendStatus(200));
nested.get("/ok", (req, res) => res.sendStatus(200));
nested.get("/places", places.getPlaces);

const router = express.Router();
router.use("/nested", nested);

const app = express();
app.set("env", "test");
app.use("/api", forwardAsyncErrors(router));

let server;
let base;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}/api/nested`;
});
after(() => server.close());

const status = async (path) =>
  (await fetch(base + path, { signal: AbortSignal.timeout(2000) })).status;

test("errors in async handlers become 500 responses", async () => {
  for (const path of ["/handler", "/middleware", "/places"])
    assert.equal(await status(path), 500, path);
  assert.equal(await status("/ok"), 200);
});
