import "dotenv/config";
import express from "express";
import cors from "cors";
import logger from "morgan";
import { runtimeConfig } from "./app/config/runtime.js";
import db from "./app/models/index.js";
import { healthRoutes } from "./app/routes/healthRoute.js";
import { shutdown } from "./app/utils/shutdown.js";
import { forwardAsyncErrors } from "./app/utils/forwardAsyncErrors.js";
import router from "./app/routes/index.js";
import passport from "passport";
import session from "express-session";
import { authenticateJwt } from "./app/middleware/auth.js";
import { createAssociations } from "./database_management.js";
import helmet from "helmet";
import swaggerDocs from "./app/utils/swagger.js";
import { initRedis } from "./app/middleware/redis.js";
import { startArticleScheduleJob } from "./app/jobs/articleScheduleJob.js";
import { startDealFinderJob } from './app/jobs/dealFinderJob.js';
import { startNewsletterJob } from './app/jobs/newsletterJob.js';

const app = express();
const runtime = runtimeConfig();
if (runtime.trustProxy) app.set("trust proxy", 1);

// Create all 1:1, 1:M and M:N
createAssociations();

const corsOptions = {
  origin: runtime.corsOrigins,
  credentials: true,
  methods: "GET, POST, PATCH, DELETE, PUT",
  allowedHeaders: "Content-Type, Authorization",
};

const jobStops = [];
(async () => {
  await initRedis();
  if (!runtime.backgroundJobs) return;
  const stopArticleSchedule = startArticleScheduleJob();
  const dealFinderTimer = startDealFinderJob();
  const newsletterWorker = startNewsletterJob();
  jobStops.push(
    stopArticleSchedule,
    () => clearInterval(dealFinderTimer),
    () => newsletterWorker?.stop(),
  );
})();

app.use(cors(corsOptions));
app.use(helmet());
app.use(healthRoutes(db.sequelize));
app.use(logger("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use(
  session({
    secret: process.env.JWT_SECRET_KEY,
    resave: false,
    saveUninitialized: false,
  })
);
app.use(passport.initialize());
app.use(passport.session());

app.set("view engine", "ejs");

app.use("/api/v1", forwardAsyncErrors(router));
app.use("/api/v1/secure", authenticateJwt, router); //middleware checking for jwt validity

// Start the server
const PORT = runtime.apiPort;
const server = app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  if (runtime.docs) swaggerDocs(app, PORT);
});

process.once("SIGTERM", async () => {
  await shutdown({ server, stops: jobStops, close: () => db.sequelize.close() });
  process.exit(0);
});
throw new Error("deliberate deploy test, revert me");
