import db from "../../models/index.js";
import { parseWelcomeImageUrl } from "./welcome.js";

const settingsId = 1;
const homepageOrigin = "https://www.putujemstravem.com";

function resolveImageUrl(value) {
  const url = value?.trim();
  return parseWelcomeImageUrl(
    url?.startsWith("/") && !url.startsWith("//") ? homepageOrigin + url : url,
  );
}

export async function getWelcomeImageUrl() {
  let settings;
  try {
    settings = await db.models.NewsletterWelcomeSettings.findByPk(settingsId);
  } catch (error) {
    if (error.original?.code !== "ER_NO_SUCH_TABLE") throw error;
  }

  const savedUrl = resolveImageUrl(settings?.image_url);
  if (savedUrl) return savedUrl;

  const homepage = await db.models.Homepage.findByPk(1, {
    attributes: ["hero_image_url"],
  });
  return resolveImageUrl(homepage?.hero_image_url);
}

export async function updateWelcomeImageUrl(value) {
  const imageUrl = parseWelcomeImageUrl(value);
  if (!imageUrl) {
    throw Object.assign(
      new Error("Unesite valjanu HTTPS poveznicu na fotografiju."),
      { status: 400 },
    );
  }
  await db.models.NewsletterWelcomeSettings.upsert({
    id: settingsId,
    image_url: imageUrl,
  });
  return imageUrl;
}
