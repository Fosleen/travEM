const nodemailer = require("nodemailer");

function createNewsletterDelivery(
  env = process.env,
  createTransport = nodemailer.createTransport,
) {
  let transport;
  return async (req, res) => {
    const { to, subject, html, text } = req.body || {};
    if (
      typeof to !== "string" ||
      to.length > 254 ||
      !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(to) ||
      typeof subject !== "string" ||
      !subject.trim() ||
      subject.length > 512 ||
      /[\r\n]/.test(subject) ||
      typeof html !== "string" ||
      !html.trim() ||
      typeof text !== "string"
    ) {
      return res.status(400).json({
        newsletterDelivery: true,
        error: { responseCode: 550, message: "Invalid email message" },
      });
    }

    const user = (env.NEWSLETTER_SMTP_USER || "noreply@putujemstravem.com")
      .trim()
      .toLowerCase();
    if (!user || !env.NEWSLETTER_SMTP_PASSWORD) {
      return res.status(503).json({
        newsletterDelivery: true,
        error: {
          code: "EAUTH",
          message: "Private Email SMTP is not configured",
        },
      });
    }

    try {
      transport ||= createTransport({
        host: "mail.privateemail.com",
        port: 465,
        secure: true,
        connectionTimeout: 5000,
        greetingTimeout: 5000,
        socketTimeout: 12000,
        auth: { user, pass: env.NEWSLETTER_SMTP_PASSWORD },
      });
      const info = await transport.sendMail({
        from: { name: "putujEM s travEM", address: user },
        to: { address: to },
        subject,
        html,
        text,
      });
      if (!info.accepted?.length) {
        throw Object.assign(new Error("SMTP rejected the recipient"), {
          code: "EENVELOPE",
          responseCode: 550,
        });
      }
      return res.json({ newsletterDelivery: true, messageId: info.messageId });
    } catch (error) {
      const detail = String(error.response || error.message || "");
      let message = "Private Email SMTP delivery failed";
      if (/daily.*(?:limit|quota)|(?:limit|quota).*daily/i.test(detail)) {
        message = "SMTP daily limit exceeded";
      } else if (
        /(?:hour|sending|rate).*(?:limit|quota)|(?:limit|quota).*exceed/i.test(
          detail,
        )
      ) {
        message = "SMTP sending limit exceeded";
      }
      return res.status(502).json({
        newsletterDelivery: true,
        error: {
          message,
          code: error.code,
          command: error.command,
          responseCode: error.responseCode,
        },
      });
    }
  };
}

module.exports = { createNewsletterDelivery };
