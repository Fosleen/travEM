import { createHash } from "node:crypto";

export const orderError = (status, message) =>
  Object.assign(new Error(message), { status });
export const emailAddress = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/u;
export const formatMoney = (cents) =>
  new Intl.NumberFormat("hr-HR", {
    style: "currency",
    currency: "EUR",
  }).format(cents / 100);

const fingerprint = (values) =>
  createHash("sha256").update(JSON.stringify(values)).digest("base64url");

export function deliveryMode(env, localEmail = false) {
  if (localEmail && env.NODE_ENV !== "production" && env.NODE_ENV !== "test")
    return "local-email";
  // Reuse the existing deployment marker that permits real outgoing mail.
  return env.NODE_ENV === "production" &&
    env.NEWSLETTER_PRODUCTION_ENABLED === "true"
    ? "live"
    : "mock";
}

export function httpUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function buildOffer(config, products, formToken, images = []) {
  const termsUrl = httpUrl(config.terms_url);
  const privacyUrl = httpUrl(config.privacy_url);
  if (!termsUrl || !privacyUrl || !products.length) return null;
  const galleries = new Map();
  for (const image of images) {
    const url = httpUrl(image.image_url);
    if (!url) continue;
    if (!galleries.has(image.product_id)) galleries.set(image.product_id, []);
    galleries.get(image.product_id).push(url);
  }
  return {
    formToken,
    revision: fingerprint([
      config.shipping_cents,
      config.free_shipping_quantity,
      config.carrier,
      config.payment_method,
      config.shipping_country,
      config.seller_name,
      config.partner_name,
      config.order_email,
      termsUrl,
      privacyUrl,
    ]),
    partnerName: config.partner_name,
    sellerName: config.seller_name,
    contactEmail: config.order_email,
    shippingCents: config.shipping_cents,
    freeShippingQuantity: config.free_shipping_quantity || null,
    carrier: config.carrier,
    paymentMethod: config.payment_method,
    shippingCountry: config.shipping_country,
    termsUrl,
    privacyUrl,
    bannerText: config.banner_text,
    ctaText: config.cta_text,
    bannerImage: httpUrl(config.banner_image_url),
    products: products.map((product) => ({
      id: product.id,
      name: product.name,
      description: product.description,
      priceCents: product.price_cents,
      imageUrl: httpUrl(product.image_url),
      imageUrls: [
        ...new Set(
          [
            httpUrl(product.image_url),
            ...(galleries.get(product.id) || []),
          ].filter(Boolean),
        ),
      ],
      revision: fingerprint([product.id, product.name, product.price_cents]),
    })),
  };
}

export function validateOrder(body) {
  const invalid = (message) => {
    throw orderError(400, message);
  };
  if (
    !body ||
    typeof body.id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      body.id,
    )
  ) {
    invalid("Osvježite obrazac i pokušajte ponovno.");
  }
  if (!Array.isArray(body.items) || !body.items.length)
    invalid("Odaberite barem jedan proizvod.");
  const ids = new Set();
  for (const item of body.items) {
    if (
      !item ||
      !Number.isSafeInteger(item.id) ||
      item.id < 1 ||
      ids.has(item.id) ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1 ||
      item.quantity > 99
    ) {
      invalid("Provjerite količine odabranih proizvoda.");
    }
    ids.add(item.id);
  }
  if (body.consent !== true)
    invalid(
      "Potvrdite da ste upoznati s uvjetima kupnje i obradom osobnih podataka.",
    );
  const customer = {};
  for (const [field, limit] of Object.entries({
    name: 120,
    street: 150,
    postalCode: 5,
    city: 100,
    phone: 35,
    email: 254,
    note: 1000,
  })) {
    const value = body.customer?.[field] ?? "";
    if (typeof value !== "string" || value.length > limit)
      invalid("Provjerite podatke za dostavu.");
    customer[field] = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim();
    if (field !== "note" && !customer[field])
      invalid("Ispunite sva obavezna polja.");
  }
  const phoneDigits = customer.phone.replace(/\D/g, "").length;
  if (
    !/^\d{5}$/.test(customer.postalCode) ||
    !emailAddress.test(customer.email) ||
    !/^\+?[\d ()./-]+$/.test(customer.phone) ||
    phoneDigits < 6 ||
    phoneDigits > 15
  ) {
    invalid("Provjerite poštanski broj, telefon i e-mail adresu.");
  }
  return {
    id: body.id.toLowerCase(),
    items: body.items,
    revision: body.revision,
    customer,
  };
}

export function priceOrder(order, offer) {
  if (order.revision !== offer.revision) return null;
  const products = new Map(
    offer.products.map((product) => [product.id, product]),
  );
  const items = [];
  let quantity = 0;
  let subtotal = 0;
  for (const item of order.items) {
    const product = products.get(item.id);
    if (!product || product.revision !== item.revision) return null;
    quantity += item.quantity;
    subtotal += item.quantity * product.priceCents;
    items.push({
      name: product.name,
      imageUrl: product.imageUrl,
      priceCents: product.priceCents,
      quantity: item.quantity,
    });
  }
  const shipping =
    offer.freeShippingQuantity && quantity >= offer.freeShippingQuantity
      ? 0
      : offer.shippingCents;
  return { items, subtotal, shipping, total: subtotal + shipping };
}

const htmlEntities = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => htmlEntities[char]);
const orderTime = new Intl.DateTimeFormat("hr-HR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Zagreb",
});

export function orderMessage(order, price, offer, article, now = new Date()) {
  const { customer } = order;
  const articleUrl = `https://www.putujemstravem.com/clanak/${encodeURIComponent(article.slug || article.id)}`;
  const created = `${orderTime.format(now)} (Zagreb)`;
  const locality = `${customer.postalCode} ${customer.city}, ${offer.shippingCountry}`;
  const totals = [
    ["Međuzbroj", formatMoney(price.subtotal)],
    [`Dostava (${offer.carrier})`, formatMoney(price.shipping)],
    ["Ukupno za naplatu", formatMoney(price.total)],
  ];
  const text = [
    `Narudžba #${order.id}`,
    `Vrijeme: ${created}`,
    `Prodavatelj: ${offer.sellerName}`,
    "",
    "Podaci za dostavu",
    customer.name,
    customer.street,
    locality,
    `Telefon: ${customer.phone}`,
    `E-mail: ${customer.email}`,
    "",
    ...price.items.map(
      ({ name, quantity, priceCents }) =>
        `${quantity} × ${name} (${formatMoney(priceCents)} po komadu) = ${formatMoney(quantity * priceCents)}`,
    ),
    "",
    ...totals.map(([label, value]) => `${label}: ${value}`),
    `Plaćanje: ${offer.paymentMethod}`,
    `Napomena: ${customer.note || "-"}`,
    `Članak: ${article.title}`,
    articleUrl,
  ].join("\n");

  const lineItems = price.items
    .map(({ name, imageUrl, quantity, priceCents }) => {
      const image = httpUrl(imageUrl);
      const thumbnail = image?.startsWith("https:")
        ? `
      <img src="${escapeHtml(image)}" alt="" width="60" style="display:block;width:60px;max-width:100%;height:auto;margin-bottom:6px;border-radius:6px;">`
        : "";
      return `<tr>
      <td style="padding:10px 5px;border-bottom:1px solid #e3e9e6;">${thumbnail}<strong>${escapeHtml(name)}</strong></td>
      <td align="center" style="padding:10px 5px;border-bottom:1px solid #e3e9e6;">${quantity}</td>
      <td align="right" style="padding:10px 5px;border-bottom:1px solid #e3e9e6;">${formatMoney(priceCents)}</td>
      <td align="right" style="padding:10px 5px;border-bottom:1px solid #e3e9e6;">${formatMoney(quantity * priceCents)}</td>
    </tr>`;
    })
    .join("");
  const totalRows = totals
    .map(([label, value], index) => {
      const style =
        index === totals.length - 1
          ? "background:#edf4cc;font-weight:bold;font-size:17px;"
          : "";
      return `<tr><td style="padding:8px;${style}">${escapeHtml(label)}</td><td align="right" style="padding:8px;${style}">${value}</td></tr>`;
    })
    .join("");
  const html = `<!doctype html>
<html lang="hr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#f1f1f1;color:#333333;font:15px/1.5 Arial,sans-serif;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f1f1;">
  <tr><td align="center" style="padding:16px 8px;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#ffffff;border:1px solid #dfdfdf;">
      <tr><td style="padding:20px;background:#121b20;color:#ffffff;">
        <strong style="color:#d2eb64;">putujEM s travEM · ${escapeHtml(offer.partnerName)}</strong>
        <h1 style="margin:5px 0;font-size:25px;">Nova narudžba</h1>
        <div style="word-break:break-word;">#${escapeHtml(order.id)}<br>${escapeHtml(created)}</div>
      </td></tr>
      <tr><td style="padding:18px;">
        <h2 style="margin:0 0 6px;font-size:18px;color:#218161;">Podaci za dostavu</h2>
        <p style="margin:0 0 16px;"><strong>${escapeHtml(customer.name)}</strong><br>
        ${escapeHtml(customer.street)}<br>${escapeHtml(locality)}<br>
        Telefon: ${escapeHtml(customer.phone)}<br>E-mail: ${escapeHtml(customer.email)}</p>
        <h2 style="margin:0 0 6px;font-size:18px;color:#218161;">Naručene karte</h2>
        <table width="100%" cellspacing="0" cellpadding="0" style="font-size:14px;">
          <thead><tr style="background:#eef4f1;text-align:left;">
            <th scope="col" style="padding:8px 5px;">Karta</th><th scope="col" style="padding:8px 5px;text-align:center;">Kol.</th>
            <th scope="col" style="padding:8px 5px;text-align:right;">Po kom.</th><th scope="col" style="padding:8px 5px;text-align:right;">Iznos</th>
          </tr></thead>
          <tbody>${lineItems}</tbody>
        </table>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:12px;">${totalRows}</table>
        <p style="margin:12px 0;"><strong>Plaćanje:</strong> ${escapeHtml(offer.paymentMethod)}<br>
        <strong>Prodavatelj:</strong> ${escapeHtml(offer.sellerName)}</p>
        <h2 style="margin:0 0 4px;font-size:17px;color:#218161;">Napomena kupca</h2>
        <p style="margin:0 0 14px;word-break:break-word;">${escapeHtml(customer.note || "-")}</p>
        <p style="margin:0;padding-top:12px;border-top:1px solid #e3e9e6;font-size:13px;">Izvor narudžbe: <a style="color:#218161;" href="${escapeHtml(articleUrl)}">${escapeHtml(article.title)}</a></p>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
  return { html, text };
}
