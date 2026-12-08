const DEFAULT_CORS_ORIGINS = [
  "https://putujemstravem.com",
  "https://www.putujemstravem.com",
  "https://travem-n1ucljdnb-putujem-s-travems-projects.vercel.app",
  "https://travem-nu.vercel.app/",
];

export const runtimeConfig = (env = process.env) => ({
  apiPort: env.API_PORT || env.PORT,
  redisUrl: env.REDIS_URL || "redis://localhost:6379",
  backgroundJobs: env.BACKGROUND_JOBS_ENABLED !== "false",
  trustProxy: env.TRUST_PROXY === "1",
  docs: env.NODE_ENV !== "production",
  corsOrigins: env.CORS_ORIGINS
    ? env.CORS_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean)
    : DEFAULT_CORS_ORIGINS,
});
