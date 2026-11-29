import db from "../models/index.js";
import { Op } from "sequelize";
import axios from "axios";
import { randomUUID } from "node:crypto";
import {
  newsletterConfig,
  assertNewsletterProduction,
} from "./newsletter/config.js";
import { assertNewsletterQueueWrite } from "./newsletterService.js";
import { createWelcomeNewsletterSender } from "./newsletter/welcome.js";
import { getWelcomeImageUrl } from "./newsletter/welcomeSettings.js";

const signupSources = new Set([
  "footer",
  "popup",
  "article_banner",
  "flight_page",
]);
const sendWelcomeNewsletter = createWelcomeNewsletterSender(
  process.env,
  undefined,
  getWelcomeImageUrl,
);

class SubscriberService {
  async getSubscribers(page, pageSize, search = "") {
    const limit = pageSize;
    const offset = (page - 1) * pageSize;
    const normalizedSearch = search.trim().toLowerCase();
    try {
      const subscribers = await db.models.Subscriber.findAndCountAll({
        limit: limit,
        offset: offset,
        where: normalizedSearch
          ? {
              email: {
                [Op.like]: `%${normalizedSearch}%`,
              },
            }
          : undefined,
        order: [["created_at", "DESC"]],
      });
      return {
        total: subscribers.count,
        totalPages: Math.ceil(subscribers.count / pageSize),
        currentPage: page,
        pageSize: pageSize,
        data: subscribers.rows,
      };
    } catch (error) {
      return [];
    }
  }

  async getNewSubscribersInPreviousPeriod() {
    const todaysDate = new Date();
    const thirtyDaysAgo = new Date();
    const sevenDaysAgo = new Date();
    const threeDaysAgo = new Date();
    const oneDayAgo = new Date();
    thirtyDaysAgo.setDate(todaysDate.getDate() - 30);
    sevenDaysAgo.setDate(todaysDate.getDate() - 7);
    threeDaysAgo.setDate(todaysDate.getDate() - 3);
    oneDayAgo.setDate(todaysDate.getDate() - 1);
    try {
      const subscribers30days = await db.models.Subscriber.findAll({
        attributes: ["created_at", "signup_source"],
        where: {
          created_at: { [Op.gte]: thirtyDaysAgo },
        },
      });
      const signupSources30days = {
        footer: 0,
        popup: 0,
        article_banner: 0,
        flight_page: 0,
        unknown: 0,
      };
      for (const { signup_source } of subscribers30days) {
        const source = signupSources.has(signup_source)
          ? signup_source
          : "unknown";
        signupSources30days[source] += 1;
      }
      return {
        data: {
          signupSources30days,
          subscribers30days: subscribers30days.length,
          subscribers7days: subscribers30days.filter(
            (el) => new Date(el.created_at) > sevenDaysAgo,
          ).length,
          subscribers3days: subscribers30days.filter(
            (el) => new Date(el.created_at) > threeDaysAgo,
          ).length,
          subscribers24hours: subscribers30days.filter(
            (el) => new Date(el.created_at) > oneDayAgo,
          ).length,
        },
      };
    } catch (error) {
      return [];
    }
  }

  async getSubscribersNoPagination() {
    try {
      const subscribers = await db.models.Subscriber.findAll({});
      return subscribers;
    } catch (error) {
      return [];
    }
  }

  async addSubscriber(email, source) {
    if (
      typeof email !== "string" ||
      email.length > 200 ||
      !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email.trim())
    ) {
      return [];
    }
    try {
      const subscriber = await db.models.Subscriber.create({
        email: email.trim(),
        signup_source: signupSources.has(source) ? source : null,
      });
      void sendWelcomeNewsletter(subscriber.email).catch((error) => {
        console.error(
          "Newsletter welcome delivery failed:",
          error.code || error.name,
        );
      });
      return subscriber;
    } catch (error) {
      console.log(error);
      return [];
    }
  }

  async sendNewsletter(subscribers, article, requestKey) {
    const config = newsletterConfig();
    assertNewsletterProduction(config);
    if (config.mode === "queue") {
      const campaign = await assertNewsletterQueueWrite().enqueue(
        article.id || article.article_id,
        { key: `manual:${requestKey || randomUUID()}` },
      );
      return { queued: true, campaignId: campaign.id };
    }
    const stored = await db.models.Article.findByPk(
      article.id || article.article_id,
    );
    if (stored?.is_deal_draft)
      throw new Error(
        "Newsletter nije dopušten za neodobren Deal Finder nacrt",
      );
    const review =
      stored && (await db.models.ArticleReview.findByPk(stored.id));
    if (review && review.status !== "approved")
      throw new Error("Članak još nije odobren za newsletter.");
    try {
      const body = {
        subscribers,
        article,
      };

      const response = await axios.post(process.env.LAMBDA_URL, body, {
        headers: {
          "Content-Type": "application/json",
          "x-api-key": process.env.X_API_KEY,
        },
      });

      return response.data;
    } catch (error) {
      console.error("Error calling Lambda:", error.message);
      throw error;
    }
  }
  async deleteSubscriber(id) {
    try {
      await db.models.Subscriber.destroy({
        where: { id: id },
      });
      return [];
    } catch (error) {
      console.log(error);
      return null;
    }
  }

  async deleteSubscriberByEmail(email) {
    try {
      const result = await db.models.Subscriber.destroy({
        where: { email: email },
      });

      return result > 0;
    } catch (error) {
      console.log("Error deleting subscriber by email:", error);
      return false;
    }
  }
}

export default new SubscriberService();
