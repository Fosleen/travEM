// utils/api.ts

const publicApiUrl =
  process.env.NEXT_PUBLIC_API_URL || "https://travem-backend.com/api/v1";

// Server rendering may reach the API directly (inside Docker); the browser always uses the public address.
export const apiUrl: string =
  (typeof window === "undefined" && process.env.API_INTERNAL_URL) ||
  publicApiUrl;
