import { Router } from "express";

export function healthRoutes(sequelize) {
  const router = new Router();

  router.get("/livez", (req, res) => res.json({ status: "ok" }));
  router.get("/healthz", async (req, res) => {
    try {
      await sequelize.authenticate();
      res.json({ status: "ok", sha: process.env.GIT_SHA });
    } catch {
      res.status(503).json({ status: "unavailable" });
    }
  });

  return router;
}
