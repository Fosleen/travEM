import { verifyUnsubscribeToken } from "../utils/unsubscribeToken.js";
import service from "../services/subscriberService.js";
import articleService from "../services/articleService.js";

class SubscriberController {
  async getSubscribers(req, res) {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 12;
    const search = typeof req.query.search === "string" ? req.query.search : "";
    try {
      const response = await service.getSubscribers(page, pageSize, search);
      if (!response || response.length == 0) {
        res.status(404).json({ error: "No subscribers found" });
      } else {
        res.status(200).json(response);
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async getSubscribersNoPagination(req, res) {
    try {
      const response = await service.getSubscribersNoPagination();
      if (!response || response.length == 0) {
        res.status(404).json({ error: "No subscribers found" });
      } else {
        res.status(200).json(response);
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async getNewSubscribersInPreviousPeriod(req, res) {
    try {
      const response = await service.getNewSubscribersInPreviousPeriod();
      if (!response || response.length == 0) {
        res.status(404).json({ error: "No subscribers found" });
      } else {
        res.status(200).json(response);
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async addSubscriber(req, res) {
    const response = await service.addSubscriber(
      req.body.email,
      req.body.source,
    );
    if (response.length == 0) {
      res.status(400).json({ error: "Error adding subscriber" });
    } else {
      res.status(200).json(response);
    }
  }

  async sendNewsletter(req, res) {
    try {
      const { subscribers, article } = req.body || {};
      if (!article?.id || !(await articleService.getArticleById(article.id))) {
        return res.status(400).json({
          error:
            "Newsletter se može poslati samo za odobreni i objavljeni članak.",
        });
      }
      const requestKey =
        req.get("Idempotency-Key") ?? req.body?.newsletter_request_key;
      if (
        requestKey !== undefined &&
        (typeof requestKey !== "string" ||
          !/^[a-zA-Z0-9_-]{1,100}$/.test(requestKey))
      ) {
        return res.status(400).json({ error: "Nevaljan ključ zahtjeva." });
      }
      const result = await service.sendNewsletter(
        subscribers,
        article,
        requestKey,
      );
      res.status(result?.queued ? 202 : 200).json({
        message: result?.queued
          ? "Newsletter je dodan u red slanja."
          : "Newsletter sent successfully",
        result,
      });
    } catch (error) {
      console.error("Error sending newsletter:", error.message);
      res.status(error.status || 500).json({
        error: error.status ? error.message : "Failed to send newsletter",
      });
    }
  }

  async deleteSubscriber(req, res) {
    const { id } = req.params;
    const response = await service.deleteSubscriber(id);
    if (response) {
      res.status(200).json({});
    } else {
      res
        .status(500)
        .json({ error: `Error while deleting subscriber with id ${id}` });
    }
  }

  async unsubscribeUser(req, res) {
    try {
      const { userToken } = req.query;

      if (!userToken) {
        return res.status(400).json({ error: "Token is required" });
      }

      const decoded = verifyUnsubscribeToken(userToken);
      const email = decoded.email;
      const response = await service.deleteSubscriberByEmail(email);

      if (response) {
        res.status(200).json({
          message: "Successfully unsubscribed",
          email: email,
        });
      } else {
        res.status(404).json({
          error: "Subscriber not found",
        });
      }
    } catch (error) {
      console.log("Error unsubscribing user:", error);

      if (error.name === "JsonWebTokenError") {
        return res.status(400).json({ error: "Invalid token" });
      }
      if (error.name === "TokenExpiredError") {
        return res.status(400).json({ error: "Token expired" });
      }

      res.status(500).json({ error: "Failed to unsubscribe" });
    }
  }
}

export default new SubscriberController();
