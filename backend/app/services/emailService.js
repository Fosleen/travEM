import { newsletterLambdaConfig } from "./newsletter/config.js";
import { createLambdaEmailSender } from "./newsletter/lambdaDelivery.js";

export function createPartnerOrderEmailSender(env = process.env, request) {
  return createLambdaEmailSender(newsletterLambdaConfig(env), request);
}
