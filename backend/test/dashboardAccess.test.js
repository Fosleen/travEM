import { test, mock, before, after } from "node:test";
import assert from "node:assert/strict";
import express from "express";

const at = (file) => new URL(file, import.meta.url).href;
const ok = (req, res) => res.sendStatus(200);

mock.module(at("../app/middleware/jwt_verify.js"), {
  namedExports: { verifyToken: (req, res) => res.sendStatus(401) },
});
mock.module(at("../app/middleware/articleAccess.js"), {
  namedExports: { requireAdmin: (req, res, next) => next() },
});
mock.module(at("../app/controllers/subscriberController.js"), {
  defaultExport: {
    getSubscribers: ok,
    addSubscriber: ok,
    getSubscribersNoPagination: ok,
    unsubscribeUser: ok,
    deleteSubscriber: ok,
    sendNewsletter: ok,
    getNewSubscribersInPreviousPeriod: ok,
  },
});

const { dashboardAccess } = await import("../app/middleware/dashboardAccess.js");
const { default: subscribers } = await import("../app/routes/subscriberRoute.js");

const guarded = express.Router();
guarded.use(dashboardAccess);
guarded.use("/subscribers", subscribers);
guarded.get(["/countries", "/admin/newsletters"], ok);

const app = express();
app.use("/guarded", guarded);
app.use("/route-only", subscribers);

let server;
let base;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const status = async (method, path) =>
  (await fetch(base + path, { method })).status;

const expect = (code, requests) => async () => {
  for (const [method, path] of requests)
    assert.equal(await status(method, path), code, `${method} ${path}`);
};

test("private reads need a login in any letter case", expect(401, [
  ["GET", "/guarded/subscribers"],
  ["GET", "/guarded/Subscribers"],
  ["GET", "/guarded/subscribers/No-Pagination"],
  ["GET", "/guarded/SUBSCRIBERS/new-subscribers-previous-period"],
  ["HEAD", "/guarded/Subscribers"],
  ["GET", "/guarded/ADMIN/newsletters"],
]));

test("subscriber routes protect themselves", expect(401, [
  ["GET", "/route-only"],
  ["GET", "/route-only/no-pagination"],
  ["GET", "/route-only/new-subscribers-previous-period"],
  ["DELETE", "/route-only/1"],
  ["POST", "/route-only/send-newsletter"],
]));

test("public routes stay public", expect(200, [
  ["POST", "/guarded/subscribers"],
  ["GET", "/guarded/subscribers/unsubscribe"],
  ["GET", "/guarded/countries"],
]));
