import { newsletterTemplate } from "./template.js";

function configurationError() {
  return Object.assign(
    new Error("Email Lambda URL or API key is missing or invalid"),
    {
      code: "EAUTH",
    },
  );
}

export function newsletterDeliveryUrl({ lambdaUrl, apiKey }) {
  let url;
  try {
    url = new URL(lambdaUrl);
  } catch {
    throw configurationError();
  }
  if (
    !apiKey ||
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  ) {
    throw configurationError();
  }
  url.pathname = `${url.pathname.replace(/\/+$/, "")}/newsletter-delivery`;
  return url.href;
}

export function createLambdaEmailSender(config, request = fetch) {
  return async (to, subject, { html, text }) => {
    const url = newsletterDeliveryUrl(config);
    const response = await request(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": config.apiKey,
      },
      body: JSON.stringify({ to, subject, html, text }),
      redirect: "error",
      signal: AbortSignal.timeout(35000),
    });

    if (response.status === 401 || response.status === 403) {
      throw Object.assign(new Error("Newsletter Lambda rejected the API key"), {
        code: "EAUTH",
      });
    }
    if (response.status === 404) {
      throw Object.assign(new Error("Email Lambda delivery route is missing"), {
        code: "EAUTH",
      });
    }
    if (response.status === 413) {
      throw Object.assign(
        new Error(
          `Newsletter Lambda rejected the request (HTTP ${response.status})`,
        ),
        {
          responseCode: 550,
        },
      );
    }
    if (response.status === 429) {
      throw Object.assign(
        new Error("Newsletter Lambda throttled the request"),
        {
          responseCode: 450,
        },
      );
    }

    const result = await response.json().catch(() => null);
    if (
      response.ok &&
      result?.newsletterDelivery === true &&
      typeof result.messageId === "string" &&
      result.messageId
    ) {
      return { messageId: result.messageId };
    }
    if (!response.ok && result?.newsletterDelivery === true && result.error) {
      const { message, code, command, responseCode } = result.error;
      throw Object.assign(new Error(message), { code, command, responseCode });
    }
    // A gateway error or an incomplete response does not prove SMTP rejected the message.
    throw new Error(`Unconfirmed email delivery (HTTP ${response.status})`);
  };
}

export function createNewsletterLambdaSender(config, request) {
  const send = createLambdaEmailSender(config, request);
  return async (email, article) => {
    const content = newsletterTemplate(article, email, config.jwtSecret);
    return send(email, `Novi članak: ${article.article_title}`, content);
  };
}
