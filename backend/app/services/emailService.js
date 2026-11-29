import { privateEmailConfig } from "./newsletter/config.js";
import { createPrivateEmailSender } from "./newsletter/smtp.js";

export function createPartnerOrderEmailSender(
  env = process.env,
  createTransport,
) {
  const send = createPrivateEmailSender(
    privateEmailConfig(env),
    createTransport,
  );
  return (to, subject, content) => send([{ address: to }], subject, content);
}

export const sendPartnerOrderEmail = createPartnerOrderEmailSender();
