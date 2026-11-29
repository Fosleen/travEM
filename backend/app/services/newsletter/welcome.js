import { privateEmailConfig } from "./config.js";
import { renderNewsletterHtml } from "./newsletterHtml.js";
import { createPrivateEmailSender } from "./smtp.js";
import { newsletterUnsubscribeUrl } from "./template.js";

const subject = "Dobro došli na newsletter putujEM s travEM!";
const preheader =
  "Prijava je potvrđena. Vodiči, savjeti i povoljne aviokarte stižu vam na e-mail.";
const intro =
  "Hvala što ste se pretplatili! U newsletteru vas čekaju vodiči za destinacije, praktični savjeti za planiranje puta, obavijesti za putnike i preporuke za povoljne aviokarte.";
const invitation =
  "Dok čekate sljedeći newsletter, zavirite u vodiče za destinacije i pronađite ideju za svoje iduće putovanje.";
const cta = "Istražite destinacije";
const destinationsUrl = "https://www.putujemstravem.com/destinacije";
const unexpectedSignup =
  "Niste se prijavili vi? Ovdje možete otkazati pretplatu.";

export function parseWelcomeImageUrl(value) {
  if (
    typeof value !== "string" ||
    !/^https:\/\//i.test(value.trim()) ||
    value.length > 2048
  )
    return "";
  try {
    const url = new URL(value.trim());
    return !url.username && !url.password && url.href.length <= 2048
      ? url.href
      : "";
  } catch {
    return "";
  }
}

export function welcomeNewsletterTemplate(email, secret, imageUrl) {
  const unsubscribeUrl = newsletterUnsubscribeUrl(email, secret);
  const photo = parseWelcomeImageUrl(imageUrl)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;");
  const body = `
    <tr>
      <td class="content-bg mobile-padding" style="background-color:#ffffff;padding:40px">
        <h1 class="text-dark mobile-title" style="margin:0 0 20px;color:#2f2936;font-size:30px;line-height:1.2">
          Dobro došli na newsletter!
        </h1>
        ${photo ? `<img src="${photo}" width="520" alt="Fotografija s putovanja" style="display:block;width:100%;max-width:520px;height:auto;border-radius:12px;margin:0 0 24px" />` : ""}
        <p class="text-gray" style="margin:0 0 16px;color:#524b59;font-size:16px;line-height:1.6">${intro}</p>
        <p class="text-gray" style="margin:0 0 24px;color:#524b59;font-size:16px;line-height:1.6">${invitation}</p>
        <table role="presentation" cellpadding="0" cellspacing="0">
        
          <tr>
            <td class="cta-button" bgcolor="#2bac82" style="background-color:#2bac82;border-radius:8px">
              <a href="${destinationsUrl}" style="display:inline-block;padding:14px 24px;color:#17141c;text-decoration:none;font-size:16px;font-weight:700">${cta}</a>
            </td>
          </tr>
        </table>
        <p class="text-gray" style="margin:24px 0 0;color:#524b59;font-size:14px;line-height:1.6">
          <a href="${unsubscribeUrl}" class="text-gray" style="color:#524b59;text-decoration:underline">${unexpectedSignup}</a>
        </p>
      </td>
    </tr>`;

  return {
    subject,
    html: renderNewsletterHtml(null, null, unsubscribeUrl, {
      subject,
      preheader,
      body,
    }),
    text: [
      subject,
      intro,
      invitation,
      `${cta} - ${destinationsUrl}`,
      unexpectedSignup,
      unsubscribeUrl,
    ].join("\n\n"),
  };
}

export function createWelcomeNewsletterSender(
  env = process.env,
  createTransport,
  loadImageUrl,
) {
  let send;
  return async (email) => {
    if (
      env.NODE_ENV !== "production" ||
      env.NEWSLETTER_PRODUCTION_ENABLED !== "true"
    )
      return;
    let imageUrl;
    try {
      imageUrl = await loadImageUrl?.();
    } catch (error) {
      console.error(
        "Newsletter welcome image unavailable:",
        error.code || error.name,
      );
    }
    const { subject, ...content } = welcomeNewsletterTemplate(
      email,
      env.JWT_SECRET,
      imageUrl,
    );
    send ||= createPrivateEmailSender(privateEmailConfig(env), createTransport);
    return send([{ address: email }], subject, content);
  };
}
