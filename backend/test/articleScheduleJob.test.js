import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { setImmediate as flush } from "node:timers/promises";

process.env.NODE_ENV = "production";
process.env.NEWSLETTER_PRODUCTION_ENABLED = "true";
process.env.NEWSLETTER_MODE = "legacy";

const at = (file) => new URL(file, import.meta.url).href;
let due = [];
let sends = 0;
let send = async () => {};

mock.module(at("../app/models/index.js"), {
  defaultExport: {
    models: {
      ArticleSchedule: { findAll: async () => due },
      ArticleReview: { findByPk: async () => null },
      Subscriber: { findAll: async () => [{ email: "a@example.com" }] },
      Article: {},
    },
  },
});
mock.module(at("../app/middleware/redis.js"), {
  namedExports: { clearCache: async () => {}, clearCacheByPattern: async () => {} },
});
mock.module(at("../app/services/subscriberService.js"), {
  defaultExport: {
    sendNewsletter: () => {
      sends += 1;
      return send();
    },
  },
});
mock.module(at("../app/services/newsletterService.js"), {
  namedExports: { assertNewsletterQueueWrite: () => {} },
});
mock.module(at("../app/utils/articlePublicationHours.js"), {
  namedExports: { isArticlePublicationTime: () => true },
});

const { processDueArticleSchedules, startArticleScheduleJob } = await import(
  "../app/jobs/articleScheduleJob.js"
);

const schedule = (fields) => {
  const row = {
    article: { id: 1 },
    notify_subscribers_on_publish: true,
    newsletter_sent_at: null,
    newsletter_send_started_at: null,
    ...fields,
  };
  row.update = async (values) => Object.assign(row, values);
  return row;
};

test("a send interrupted by a restart is not repeated", async () => {
  sends = 0;
  const row = schedule({ newsletter_send_started_at: new Date() });
  due = [row];
  await processDueArticleSchedules();
  assert.equal(sends, 0);
  assert.match(row.newsletter_send_error, /prekinuto/);
  assert.ok(row.publish_processed_at);
});

test("a new scheduled article is sent once", async () => {
  sends = 0;
  due = [schedule()];
  await processDueArticleSchedules();
  assert.equal(sends, 1);
});

test("stopping the job waits for the running send and starts no other", async () => {
  sends = 0;
  let finish;
  send = () => new Promise((resolve) => (finish = resolve));
  const second = schedule();
  due = [schedule(), second];
  const stop = startArticleScheduleJob();
  while (!finish) await flush();

  let stopped = false;
  const stopping = stop().then(() => (stopped = true));
  await flush();
  assert.equal(stopped, false);

  finish();
  await stopping;
  assert.equal(sends, 1);
  assert.equal(second.newsletter_send_started_at, null);
});
