import { test } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { verifyUnsubscribeToken } from "../app/utils/unsubscribeToken.js";

const env = { JWT_SECRET: "new-secret", JWT_SECRET_PREVIOUS: "old-secret" };
const sign = (secret, options) => jwt.sign({ email: "a@example.com" }, secret, options);

test("links signed with the current or previous secret work", () => {
  for (const secret of ["new-secret", "old-secret"])
    assert.equal(verifyUnsubscribeToken(sign(secret), env).email, "a@example.com");
});

test("other secrets are rejected", () => {
  assert.throws(() => verifyUnsubscribeToken(sign("wrong"), env), { name: "JsonWebTokenError" });
  assert.throws(
    () => verifyUnsubscribeToken(sign("old-secret"), { JWT_SECRET: "new-secret" }),
    { name: "JsonWebTokenError" },
  );
});

test("an expired old link is reported as expired", () => {
  assert.throws(
    () => verifyUnsubscribeToken(sign("old-secret", { expiresIn: -1 }), env),
    { name: "TokenExpiredError" },
  );
});
