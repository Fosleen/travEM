import { test } from "node:test";
import assert from "node:assert/strict";
import { setImmediate as flush, setTimeout as sleep } from "node:timers/promises";
import { createNewsletterWorker } from "../app/services/newsletter/worker.js";
import { shutdown } from "../app/utils/shutdown.js";

test("stopping the newsletter worker waits for the email being sent", async () => {
  let finish;
  let dispatched = 0;
  const worker = createNewsletterWorker({
    queue: {
      hasWork: async () => true,
      dispatchOne: () => {
        dispatched += 1;
        return new Promise((resolve) => (finish = () => resolve(true)));
      },
    },
    subscribe: () => () => {},
  });
  worker.start();
  while (!finish) await sleep(5);

  let stopped = false;
  const stopping = worker.stop().then(() => (stopped = true));
  await flush();
  assert.equal(stopped, false);

  finish();
  await stopping;
  assert.equal(dispatched, 1);
});

test("shutdown stops requests, waits for jobs, then closes the database", async () => {
  const events = [];
  let finishJob;
  const done = shutdown({
    server: {
      close: (callback) => {
        events.push("server");
        callback();
      },
      closeIdleConnections: () => {},
    },
    stops: [() => new Promise((resolve) => (finishJob = resolve)), undefined],
    close: async () => events.push("database"),
  });
  await flush();
  assert.deepEqual(events, ["server"]);
  finishJob();
  await done;
  assert.deepEqual(events, ["server", "database"]);
});
