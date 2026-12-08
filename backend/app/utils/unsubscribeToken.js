import jwt from "jsonwebtoken";

export function verifyUnsubscribeToken(token, env = process.env) {
  try {
    return jwt.verify(token, env.JWT_SECRET);
  } catch (error) {
    if (error.message !== "invalid signature" || !env.JWT_SECRET_PREVIOUS)
      throw error;
    return jwt.verify(token, env.JWT_SECRET_PREVIOUS);
  }
}
