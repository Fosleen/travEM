import {
  isArticlePublicationTime,
  publicationHoursError,
} from "../utils/articlePublicationHours.js";
import {
  clearCache,
  clearCacheByPattern,
  getOrSetCache,
} from "../middleware/redis.js";
import articleService from "../services/articleService.js";
import videoService from "../services/videoService.js";
import jwt from "jsonwebtoken";
import db from "../models/index.js";

const canIncludeScheduledArticles = async (req) => {
  if (req.query.includeScheduled !== "true") {
    return false;
  }

  const authHeader = req.headers["authorization"];

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }

  try {
    const decoded = jwt.verify(
      authHeader.split(" ")[1],
      process.env.JWT_SECRET_KEY,
    );
    const user = await db.models.User.findByPk(decoded.id);
    return Number(user?.is_admin) === 1;
  } catch (error) {
    return false;
  }
};

class ArticleController {
  async getArticles(req, res) {
    try {
      const page = parseInt(req.query.page) || 1;
      const pageSize = parseInt(req.query.pageSize) || 12;
      const articleType = parseInt(req.query.articleType) || null;
      const includeScheduled = await canIncludeScheduledArticles(req);

      const response = await articleService.getArticles(
        page,
        pageSize,
        articleType,
        includeScheduled,
      );

      if (!response || response.data.length === 0 || response.total === 0) {
        res.status(404).json({ error: "No articles found" });
      } else {
        res.status(200).json(response);
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async getTipsFeaturedArticle(req, res) {
    try {
      const { articleTypeId } = req.params;

      const response =
        await articleService.getTipsFeaturedArticle(articleTypeId);

      if (!response) {
        res.status(404).json({ error: "No featured tips article found" });
      } else {
        res.status(200).json(response);
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async getArticleBySearchTerm(req, res) {
    try {
      const { name } = req.params;
      const page = parseInt(req.query.page) || 1;
      const pageSize = parseInt(req.query.pageSize) || 200;
      const includeScheduled = await canIncludeScheduledArticles(req);

      const response = await articleService.getArticleBySearchTerm(
        name,
        page,
        pageSize,
        includeScheduled,
      );

      if (!response || response.length == 0 || response.total === 0) {
        res.status(404).json({ error: `No article found by name ${name}` });
      } else {
        res.status(200).json(response);
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async getArticleById(req, res) {
    try {
      const useCache = req.query.noCache !== "true";
      const { id } = req.params;
      const includeScheduled = await canIncludeScheduledArticles(req);
      const cacheKey = includeScheduled
        ? `article:${id}:admin`
        : `article:${id}`;

      let response = await getOrSetCache(
        cacheKey,
        async () => {
          return await articleService.getArticleById(id, includeScheduled);
        },
        useCache,
      );
      if (response?.user && response.user.is_admin === undefined) {
        await clearCache(cacheKey);
        response = await articleService.getArticleById(id, includeScheduled);
      }

      if (!response || response.length == 0) {
        res
          .status(404)
          .json({ error: `Article with the provided ID doesn't exist` });
      } else {
        res.status(200).json(response);
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error " + error });
    }
  }

  async getArticleBySlug(req, res) {
    try {
      const useCache = req.query.noCache !== "true";
      const { slug } = req.params;
      const includeScheduled = await canIncludeScheduledArticles(req);
      const cacheKey = includeScheduled
        ? `article-slug:${slug}:admin`
        : `article-slug:${slug}`;

      let response = await getOrSetCache(
        cacheKey,
        () => articleService.getArticleBySlug(slug, includeScheduled),
        useCache,
      );
      if (response?.user && response.user.is_admin === undefined) {
        await clearCache(cacheKey);
        response = await articleService.getArticleBySlug(
          slug,
          includeScheduled,
        );
      }

      if (!response) {
        return res.status(404).json({ error: "Article not found" });
      }

      return res.status(200).json(response);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async addArticle(req, res) {
    if (req.body.publish_at && !isArticlePublicationTime(req.body.publish_at))
      return res.status(400).json({ error: publicationHoursError });
    try {
      const response = await articleService.addArticle(
        req.body.title,
        req.body.subtitle,
        req.body.description,
        req.body.main_image_url,
        req.body.date_written,
        req.body.date_updated,
        req.body.metatags,
        req.body.user_id,
        req.body.article_type_id,
        req.body.country_id,
        req.body.place_id,
        req.body.airport_city_id,
        req.body.is_far_destination,
        req.body.is_tips_featured,
        req.body.domago_partner_enabled,
        req.body.publish_at,
        req.body.publish_timezone,
        req.body.notify_subscribers_on_publish,
        Number(req.user.is_admin) !== 1,
        req.body.my_travel_map_enabled,
      );

      if (req.body.video) {
        const video = await videoService.addVideo(
          req.body.video,
          response.id,
          null,
          null,
        );
        if (video === undefined) {
          return res
            .status(500)
            .json({ error: "Članak je spremljen, ali video nije spremljen." });
        }
      }
      await clearCacheByPattern("continent-countries:*");
      return res.status(200).json(response);
    } catch (error) {
      const databaseError = error.original;
      const tooLongColumn =
        databaseError?.code === "ER_DATA_TOO_LONG"
          ? databaseError.sqlMessage?.match(/for column '([a-zA-Z0-9_]+)'/)?.[1]
          : undefined;
      console.error("Article creation failed", {
        name: error.name,
        code: databaseError?.code,
        column: tooLongColumn,
        table: error.table,
        fields: error.errors?.map(({ path }) => path),
      });
      if (error.name === "SequelizeForeignKeyConstraintError") {
        return res.status(400).json({
          error:
            "Neki od povezanih podataka više nisu dostupni. Provjerite odabire u obrascu.",
        });
      }
      if (error.name === "SequelizeValidationError") {
        return res
          .status(400)
          .json({ error: "Provjerite obavezna polja i unesene vrijednosti." });
      }
      return res.status(500).json({
        error: "Spremanje članka nije uspjelo zbog pogreške na poslužitelju.",
      });
    }
  }

  async getHomepageArticles(req, res) {
    const useCache = req.query.noCache !== "true";
    const includeScheduled = await canIncludeScheduledArticles(req);
    const cacheKey = includeScheduled
      ? `homepage-articles:admin`
      : `homepage-articles`;

    const response = await getOrSetCache(
      cacheKey,
      async () => {
        return await articleService.getHomepageArticles(includeScheduled);
      },
      useCache,
    );

    if (response.length == 0) {
      res.status(404).json({ error: "No articles for homepage found" });
    } else {
      res.status(200).json(response);
    }
  }

  async getTopCountryArticle(req, res) {
    try {
      const { id } = req.params;
      const useCache = req.query.noCache !== "true";
      const cacheKey = `top-country-article:v2:${id}`;

      const response = await getOrSetCache(
        cacheKey,
        async () => {
          return await articleService.getTopCountryArticle(id);
        },
        useCache,
      );

      if (!response || response.length == 0) {
        res.status(200).json({ error: "No top article found for country" });
      } else {
        res.status(200).json(response);
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async getArticlesByCountryId(req, res) {
    try {
      const { id } = req.params;
      const response = await articleService.getArticlesByCountryId(id);

      if (!response || response.length == 0) {
        res
          .status(404)
          .json({ error: `No articles for country with id ${id} found` });
      } else {
        res.status(200).json(response);
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async getArticlesByPlaceId(req, res) {
    try {
      const { id } = req.params;
      const response = await articleService.getArticlesByPlaceId(id);

      if (!response || response.length == 0) {
        res
          .status(404)
          .json({ error: `No articles for place with id ${id} found` });
      } else {
        res.status(200).json(response);
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async getRecommendedArticles(req, res) {
    try {
      const { id } = req.params;
      const { type } = req.query;
      const response = await articleService.getRecommendedArticles(id, type);

      if (response == "No starting article found") {
        res
          .status(404)
          .json({ error: `No recommended articles found for that id` });
      } else {
        res.status(200).json(response);
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async updateOrCreateTopCountryArticle(req, res) {
    try {
      const response = await articleService.updateOrCreateTopCountryArticle(
        req.body.article_id,
      );

      if (response == "Article not found") {
        res
          .status(404)
          .json({ error: `Article with the provided ID doesn't exist` });
      } else if (response == "Article country not found") {
        res
          .status(404)
          .json({ error: `Article does not belong to any country` });
      } else if (!response || response.length == 0) {
        res.status(500).json({ error: "Internal server error" });
      } else {
        await clearCache(`top-country-article:v2:${response.countryId}`);
        res.status(200).json(response);
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async updateOrCreateTopPlaceArticle(req, res) {
    try {
      const response = await articleService.updateOrCreateTopPlaceArticle(
        req.body.article_id,
      );

      if (response === "Article not found") {
        return res.status(404).json({ error: "Article not found" });
      }

      if (response === "Article place not found") {
        return res
          .status(400)
          .json({ error: "Article does not belong to a place" });
      }

      if (!response) {
        return res.status(500).json({ error: "Internal server error" });
      }

      return res.status(200).json(response);
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async updateOrCreateTopHomepageArticles(req, res) {
    const response = await articleService.updateOrCreateTopHomepageArticles(
      req.body.article_id,
      req.params.specialTypeId,
    );

    if (response.length == 0) {
      res.status(500).json({ error: `No articles updated` });
    } else {
      await clearCache(`homepage-articles`);
      res.status(200).json(response);
    }
  }

  async patchArticle(req, res) {
    if (req.body.publish_at && !isArticlePublicationTime(req.body.publish_at))
      return res.status(400).json({ error: publicationHoursError });
    try {
      const response = await articleService.patchArticle(
        req.params.id,
        req.body.title,
        req.body.subtitle,
        req.body.description,
        req.body.metatags,
        req.body.main_image_url,
        req.body.date_written,
        req.body.date_updated,
        req.body.article_type_id,
        req.body.user_id,
        req.body.country_id,
        req.body.place_id,
        req.body.airport_city_id,
        req.body.is_far_destination,
        req.body.is_tips_featured,
        req.body.domago_partner_enabled,
        req.body.publish_at,
        req.body.publish_timezone,
        req.body.notify_subscribers_on_publish,
        req.articleTransaction,
        req.body.my_travel_map_enabled,
      );

      if (!response)
        return res
          .status(500)
          .json({ error: "Spremanje članka nije uspjelo." });
      if (response === "Article not found") {
        return res
          .status(404)
          .json({ error: "Article with the provided ID doesn't exist" });
      } else {
        await clearCache(`article:${req.params.id}`);
        await clearCache(`article:${req.params.id}:admin`);
        if (response?.slug) {
          await clearCache(`article-slug:${response.slug}`);
          await clearCache(`article-slug:${response.slug}:admin`);
        }
        await clearCacheByPattern("continent-countries:*");
        res.status(200).json(response);
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async deleteArticle(req, res) {
    try {
      const { id } = req.params;
      const response = await articleService.deleteArticle(
        id,
        req.articleTransaction,
      );

      if (response) {
        await clearCache(`article:${id}`);
        await clearCache(`article:${id}:admin`);
        if (response.slug) {
          await clearCache(`article-slug:${response.slug}`);
          await clearCache(`article-slug:${response.slug}:admin`);
        }
        await clearCacheByPattern("continent-countries:*");
        res.status(200).json({});
      } else {
        return res.status(500).json({ error: "Internal server error" });
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async deleteTopCountryArticle(req, res) {
    try {
      const { id } = req.params;
      const response = await articleService.deleteTopCountryArticle(id);

      if (response) {
        await clearCache(`top-country-article:v2:${response}`);
        res.status(200).json({});
      } else {
        return res.status(500).json({ error: "Internal server error" });
      }
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }

  async deleteTopPlaceArticle(req, res) {
    try {
      const response = await articleService.deleteTopPlaceArticle(
        req.params.id,
      );

      if (!response) {
        return res
          .status(404)
          .json({ error: "Article is not featured for a place" });
      }

      return res.status(200).json({});
    } catch (error) {
      return res.status(500).json({ error: "Internal server error" });
    }
  }
}

export default new ArticleController();
