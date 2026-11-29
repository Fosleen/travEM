import db from "../models/index.js";
import { Op, Sequelize } from "sequelize";
import { createUniqueArticleSlug } from "../utils/articleSlug.js";
import { approvedArticleWhere } from "../utils/articleReviewVisibility.js";
import {
  rankArticleSearchResults,
  TOP_COUNTRY_ARTICLE_TYPE_ID,
} from "./articleSearch.js";

let affiliateTablesAvailable = true;
const DOMAGO_SPECIAL_TYPE = "domago_partner";

const setDomagoPartnerState = async (articleId, enabled, transaction) => {
  let specialType = await db.models.ArticleSpecialType.findOne({
    where: { name: DOMAGO_SPECIAL_TYPE },
    transaction,
  });
  if (!specialType && !parseBooleanValue(enabled)) return;
  if (!specialType)
    specialType = await db.models.ArticleSpecialType.create(
      { name: DOMAGO_SPECIAL_TYPE },
      { transaction },
    );
  const where = { articleId, articleSpecialTypeId: specialType.id };
  if (parseBooleanValue(enabled)) {
    await db.models.Article_ArticleSpecialType.findOrCreate({
      where,
      defaults: where,
      transaction,
    });
  } else {
    await db.models.Article_ArticleSpecialType.destroy({ where, transaction });
  }
};

const parseBooleanValue = (value) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;

  if (typeof value === "string") {
    const normalizedValue = value.trim().toLowerCase();
    return normalizedValue === "1" || normalizedValue === "true";
  }

  return false;
};

const isTipsArticleType = async (articleTypeId, transaction = null) => {
  const normalizedArticleTypeId = Number(articleTypeId);

  if (!normalizedArticleTypeId || Number.isNaN(normalizedArticleTypeId)) {
    return false;
  }

  const articleType = await db.models.ArticleType.findByPk(
    normalizedArticleTypeId,
    {
      transaction,
    },
  );

  return parseBooleanValue(articleType?.isTipsType);
};

const normalizeNullableId = (value) => {
  const parsedValue = Number(value);

  if (
    value === null ||
    value === undefined ||
    value === "" ||
    Number.isNaN(parsedValue)
  ) {
    return null;
  }

  return parsedValue;
};

export const getArticleScheduleInclude = () => ({
  model: db.models.ArticleSchedule,
  required: false,
});

export const getPublicArticleWhere = (additionalWhere = {}) => ({
  ...additionalWhere,
  is_deal_draft: false,
  [Op.and]: [
    approvedArticleWhere(),
    ...(additionalWhere[Op.and] || []),
    {
      [Op.or]: [
        { "$article_schedule.id$": null },
        { "$article_schedule.publish_at$": null },
        { "$article_schedule.publish_at$": { [Op.lte]: new Date() } },
      ],
    },
  ],
});

const hasSchedulePayload = (
  publish_at,
  publish_timezone,
  notify_subscribers_on_publish,
) => {
  return (
    publish_at !== undefined ||
    publish_timezone !== undefined ||
    notify_subscribers_on_publish !== undefined
  );
};

const normalizeSchedulePayload = (
  articleId,
  publish_at,
  publish_timezone,
  notify_subscribers_on_publish,
) => ({
  articleId,
  publish_at: publish_at || null,
  publish_timezone: publish_timezone || "Europe/Zagreb",
  notify_subscribers_on_publish: parseBooleanValue(
    notify_subscribers_on_publish,
  ),
  newsletter_sent_at: null,
  newsletter_send_started_at: null,
  newsletter_send_error: null,
  publish_processed_at: null,
  publish_process_error: null,
});

class ArticleService {
  async getReadMoreGuides() {
    return db.models.Article.findAll({
      attributes: ["id", "title", "slug", "metatags"],
      where: getPublicArticleWhere({ articleTypeId: 1 }),
      include: [
        { ...getArticleScheduleInclude(), attributes: [] },
        {
          model: db.models.Place,
          attributes: [
            "name",
            "name_genitive",
            "name_dative",
            "name_accusative",
            "name_locative",
          ],
        },
        { model: db.models.Country, attributes: ["name"] },
      ],
      order: [["id", "ASC"]],
    });
  }
  async resetOtherTipsFeaturedArticles(
    articleTypeId,
    currentArticleId,
    transaction,
  ) {
    if (!(await isTipsArticleType(articleTypeId, transaction))) {
      return;
    }

    const where = {
      articleTypeId: Number(articleTypeId),
    };

    if (currentArticleId) {
      where.id = {
        [Op.ne]: Number(currentArticleId),
      };
    }

    await db.models.Article.update(
      {
        isTipsFeatured: false,
      },
      {
        where,
        transaction,
      },
    );
  }

  async getArticles(
    page,
    pageSize,
    articleType,
    includeScheduled = false,
    ownerId = null,
  ) {
    const limit = pageSize;
    const offset = (page - 1) * pageSize;
    const optionalArticleTypeWhere = articleType
      ? { articleTypeId: articleType }
      : {};
    if (ownerId) optionalArticleTypeWhere.userId = ownerId;

    try {
      const articles = await db.models.Article.findAndCountAll({
        limit: limit,
        offset: offset,
        include: [
          ...(includeScheduled
            ? [{ model: db.models.ArticleReview, as: "review" }]
            : []),
          {
            model: db.models.ArticleType,
          },
          {
            model: db.models.AirportCity,
          },
          {
            model: db.models.Country,
          },
          {
            model: db.models.Place,
          },
          getArticleScheduleInclude(),
        ],
        where: includeScheduled
          ? optionalArticleTypeWhere
          : getPublicArticleWhere(optionalArticleTypeWhere),
        order: [["date_written", "DESC"]],
      });

      return {
        total: articles.count,
        totalPages: Math.ceil(articles.count / pageSize),
        currentPage: page,
        pageSize: pageSize,
        data: articles.rows,
      };
    } catch (error) {
      console.log(error);
      return [];
    }
  }

  async getTipsFeaturedArticle(articleTypeId) {
    try {
      const normalizedArticleTypeId = Number(articleTypeId);

      if (!(await isTipsArticleType(normalizedArticleTypeId))) {
        return null;
      }

      const featuredArticle = await db.models.Article.findOne({
        include: [
          {
            model: db.models.ArticleType,
          },
          {
            model: db.models.AirportCity,
          },
          {
            model: db.models.Country,
          },
          {
            model: db.models.Place,
          },
          getArticleScheduleInclude(),
        ],
        where: getPublicArticleWhere({
          articleTypeId: normalizedArticleTypeId,
          isTipsFeatured: true,
        }),
        order: [["date_written", "DESC"]],
      });

      if (featuredArticle) {
        return featuredArticle;
      }

      const newestArticle = await db.models.Article.findOne({
        include: [
          {
            model: db.models.ArticleType,
          },
          {
            model: db.models.AirportCity,
          },
          {
            model: db.models.Country,
          },
          {
            model: db.models.Place,
          },
          getArticleScheduleInclude(),
        ],
        where: getPublicArticleWhere({
          articleTypeId: normalizedArticleTypeId,
        }),
        order: [["date_written", "DESC"]],
      });

      return newestArticle;
    } catch (error) {
      console.log(error);
      return null;
    }
  }

  async getArticle(where, includeScheduled = false) {
    const include = [
      {
        model: db.models.User,
        attributes: ["id", "username", "first_name", "last_name", "is_admin"],
      },
      {
        model: db.models.GalleryImage,
        separate: true,
      },
      {
        model: db.models.Video,
      },
      {
        model: db.models.Country,
      },
      {
        model: db.models.Place,
      },
      {
        model: db.models.ArticleType,
      },
      getArticleScheduleInclude(),
      ...(includeScheduled
        ? [{ model: db.models.ArticleReview, as: "review" }]
        : []),
      {
        model: db.models.ArticleAffiliateLink,
        as: "affiliate_links",
        separate: true,
        ...(includeScheduled ? {} : { where: { is_enabled: true } }),
        order: [["sort_order", "ASC"]],
        include: [{ model: db.models.AffiliatePartner, as: "partner" }],
      },
      {
        model: db.models.Section,
        separate: true,
        order: [["order", "ASC"]],
        include: [
          {
            model: db.models.SectionImage,
          },
          {
            model: db.models.SectionIcon,
          },
        ],
      },
      {
        model: db.models.ArticleSpecialType,
        through: {
          attributes: [],
        },
      },
    ];

    const findArticle = (queryInclude) =>
      db.models.Article.findOne({
        where: includeScheduled ? where : getPublicArticleWhere(where),
        include: queryInclude,
      });

    const includeWithoutAffiliateLinks = include.filter(
      (item) => item.as !== "affiliate_links",
    );

    try {
      const article = await findArticle(
        affiliateTablesAvailable ? include : includeWithoutAffiliateLinks,
      );
      if (article && !affiliateTablesAvailable) {
        article.setDataValue("affiliate_links", []);
      }
      if (article)
        article.setDataValue(
          "domagoPartnerEnabled",
          article.article_special_types?.some(
            (type) => type.name === DOMAGO_SPECIAL_TYPE,
          ) || false,
        );
      return article;
    } catch (error) {
      const missingAffiliateTable =
        error?.original?.code === "ER_NO_SUCH_TABLE" ||
        /affiliate_partner|article_affiliate_link/i.test(error?.message || "");

      if (missingAffiliateTable) {
        affiliateTablesAvailable = false;
        console.warn(
          "Affiliate tables are not installed; returning the article without affiliate links.",
        );
        const article = await findArticle(includeWithoutAffiliateLinks);
        if (article) {
          article.setDataValue("affiliate_links", []);
          article.setDataValue(
            "domagoPartnerEnabled",
            article.article_special_types?.some(
              (type) => type.name === DOMAGO_SPECIAL_TYPE,
            ) || false,
          );
        }
        return article;
      }

      console.log(error);
      return null;
    }
  }

  async getArticleById(id, includeScheduled = false) {
    return this.getArticle({ id }, includeScheduled);
  }

  async getArticleBySlug(slug, includeScheduled = false) {
    return this.getArticle({ slug }, includeScheduled);
  }

  async getRecommendedArticles(id, type) {
    const recommendedArticles = [];
    let nmbrSameType = 0;
    let nmbrSamePlace = 0;
    let nmbrSameCountry = 0;

    if (type == "article") {
      const startingArticle = await db.models.Article.findOne({
        include: [getArticleScheduleInclude()],
        where: getPublicArticleWhere({ id }),
      });

      if (!startingArticle) {
        return "No starting article found";
      }

      if (startingArticle.articleTypeId == 1) {
        if (startingArticle.placeId) {
          nmbrSamePlace = 2;
        }

        startingArticle.placeId ? (nmbrSameCountry = 2) : (nmbrSameCountry = 4);
      } else if (
        startingArticle.articleTypeId == 2 ||
        (await isTipsArticleType(startingArticle.articleTypeId))
      ) {
        nmbrSameType = 4;
      }

      if (nmbrSameType > 0) {
        let articlesSameType;

        if (await isTipsArticleType(startingArticle.articleTypeId)) {
          articlesSameType = await db.models.Article.findAll({
            include: [getArticleScheduleInclude()],
            where: getPublicArticleWhere({
              articleTypeId: startingArticle.articleTypeId,
              id: { [Op.notIn]: [id] },
            }),
            order: Sequelize.literal("rand()"),
            limit: nmbrSameType,
          });
        } else if (startingArticle.articleTypeId == 2) {
          articlesSameType = await db.models.Article.findAll({
            include: [getArticleScheduleInclude()],
            where: getPublicArticleWhere({
              articleTypeId: startingArticle.articleTypeId,
              id: { [Op.notIn]: [id] },
            }),
            order: [["date_written", "DESC"]],
            limit: nmbrSameType,
          });
        }

        articlesSameType.forEach((el) => {
          recommendedArticles.push(el);
        });
      }

      if (nmbrSamePlace > 0) {
        const articlesSamePlace = await db.models.Article.findAll({
          include: [getArticleScheduleInclude()],
          where: getPublicArticleWhere({
            placeId: startingArticle.placeId,
            id: { [Op.notIn]: [id] },
          }),
          order: Sequelize.literal("rand()"),
          limit: nmbrSamePlace,
        });

        articlesSamePlace.forEach((el) => {
          recommendedArticles.push(el);
        });
      }

      if (nmbrSameCountry > 0) {
        const articlesSameCountry = await db.models.Article.findAll({
          include: [getArticleScheduleInclude()],
          where: getPublicArticleWhere({
            countryId: startingArticle.countryId,
            id: {
              [Op.notIn]: [
                id,
                ...recommendedArticles.map((article) => article.id),
              ],
            },
          }),
          order: Sequelize.literal("rand()"),
          limit: nmbrSameCountry,
        });

        articlesSameCountry.forEach((el) => {
          recommendedArticles.push(el);
        });
      }
    } else if (type == "country-page" || type == "place-page") {
      let startingDestination = null;

      if (type == "place-page") {
        startingDestination = await db.models.Place.findByPk(id);
      } else {
        startingDestination = await db.models.Country.findByPk(id);
      }

      const articlesSelectedCountry = await db.models.Article.findAll({
        include: [getArticleScheduleInclude()],
        where: getPublicArticleWhere({
          countryId:
            type == "place-page"
              ? startingDestination.countryId
              : startingDestination.id,
          id: {
            [Op.notIn]: [id, ...recommendedArticles.map((el) => el.id)],
          },
        }),
        order: Sequelize.literal("rand()"),
        limit: 2,
      });

      articlesSelectedCountry.forEach((element) => {
        recommendedArticles.push(element);
      });
    }

    if (recommendedArticles.length != 4) {
      const randomArticles = await db.models.Article.findAll({
        include: [getArticleScheduleInclude()],
        where: getPublicArticleWhere({
          articleTypeId: 1,
          id: {
            [Op.notIn]: [
              id,
              ...recommendedArticles.map((article) => article.id),
            ],
          },
        }),
        order: Sequelize.literal("rand()"),
        limit: 4 - recommendedArticles.length,
      });

      randomArticles.forEach((el) => {
        recommendedArticles.push(el);
      });
    }

    return recommendedArticles;
  }

  async addArticle(
    title,
    subtitle,
    description,
    main_image_url,
    date_written,
    date_updated,
    metatags,
    user_id,
    article_type_id,
    country_id,
    place_id,
    airport_city_id,
    is_far_destination,
    is_tips_featured,
    domago_partner_enabled,
    publish_at,
    publish_timezone,
    notify_subscribers_on_publish,
    reviewRequired = false,
    myTravelMapEnabled = false,
  ) {
    const transaction = await db.sequelize.transaction();

    try {
      const normalizedArticleTypeId = Number(article_type_id);
      const slug = await createUniqueArticleSlug(db.models.Article, title, {
        transaction,
      });
      const shouldBeTipsFeatured =
        (await isTipsArticleType(normalizedArticleTypeId, transaction)) &&
        parseBooleanValue(is_tips_featured);

      if (shouldBeTipsFeatured) {
        await this.resetOtherTipsFeaturedArticles(
          normalizedArticleTypeId,
          null,
          transaction,
        );
      }

      const article = await db.models.Article.create(
        {
          title: title,
          slug,
          subtitle: subtitle,
          description: description,
          main_image_url: main_image_url,
          date_written: date_written,
          date_updated: date_updated || null,
          metatags: metatags,
          userId: normalizeNullableId(user_id),
          articleTypeId: normalizedArticleTypeId,
          countryId: normalizeNullableId(country_id),
          placeId: normalizeNullableId(place_id),
          airportCityId: normalizeNullableId(airport_city_id),
          isFarDestination: parseBooleanValue(is_far_destination),
          isTipsFeatured: shouldBeTipsFeatured,
          myTravelMapEnabled: parseBooleanValue(myTravelMapEnabled),
        },
        {
          transaction,
        },
      );

      if (
        hasSchedulePayload(
          publish_at,
          publish_timezone,
          notify_subscribers_on_publish,
        )
      ) {
        await db.models.ArticleSchedule.create(
          normalizeSchedulePayload(
            article.id,
            publish_at,
            publish_timezone,
            notify_subscribers_on_publish,
          ),
          { transaction },
        );
      }

      if (parseBooleanValue(domago_partner_enabled)) {
        await setDomagoPartnerState(
          article.id,
          domago_partner_enabled,
          transaction,
        );
      }
      if (reviewRequired)
        await db.models.ArticleReview.create(
          { article_id: article.id, status: "pending" },
          { transaction },
        );
      await transaction.commit();

      return article;
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  async getHomepageArticles(includeScheduled = false) {
    try {
      const articles = await db.models.Article.findAll({
        include: [
          getArticleScheduleInclude(),
          {
            model: db.models.ArticleSpecialType,
            through: db.models.Article_ArticleSpecialType,
            where: {
              id: [1, 3, 4, 5],
            },
          },
          {
            model: db.models.Country,
          },
        ],
        where: includeScheduled ? {} : getPublicArticleWhere(),
      });

      return articles;
    } catch (error) {
      return [];
    }
  }

  async getTopCountryArticle(id) {
    try {
      const article = await db.models.Article.findOne({
        subQuery: false,
        where: getPublicArticleWhere({
          countryId: id,
        }),
        include: [
          getArticleScheduleInclude(),
          {
            model: db.models.ArticleSpecialType,
            through: {
              attributes: [],
            },
            where: {
              id: TOP_COUNTRY_ARTICLE_TYPE_ID,
            },
          },
          {
            model: db.models.Section,
            separate: true,
            order: [["order", "ASC"]],
            include: [
              {
                model: db.models.SectionIcon,
              },
            ],
          },
        ],
      });

      return article;
    } catch (error) {
      console.log(error);
      return [];
    }
  }

  async getArticlesByCountryId(id) {
    try {
      const articles = await db.models.Article.findAll({
        include: [getArticleScheduleInclude()],
        where: getPublicArticleWhere({
          countryId: id,
        }),
      });

      return articles;
    } catch (error) {
      return [];
    }
  }

  async getArticlesByPlaceId(id) {
    try {
      const articles = await db.models.Article.findAll({
        include: [getArticleScheduleInclude()],
        where: getPublicArticleWhere({
          placeId: id,
        }),
      });

      return articles;
    } catch (error) {
      return [];
    }
  }

  async searchPublicArticles(name, page, pageSize, ownerId) {
    const { Article, Country, ArticleSpecialType } = db.models;
    const ownerWhere = ownerId ? { userId: ownerId } : {};
    const candidates = await Article.findAll({
      attributes: ["id", "title", "metatags", "countryId", "date_written"],
      where: getPublicArticleWhere(ownerWhere),
      include: [
        { ...getArticleScheduleInclude(), attributes: [] },
        { model: Country, attributes: ["name"] },
        {
          model: ArticleSpecialType,
          attributes: ["id"],
          through: { attributes: [] },
          where: { id: TOP_COUNTRY_ARTICLE_TYPE_ID },
          required: false,
        },
      ],
    });

    const rankedIds = rankArticleSearchResults(candidates, name);
    const offset = (page - 1) * pageSize;
    const pageIds = rankedIds.slice(offset, offset + pageSize);
    const articles = pageIds.length
      ? await Article.findAll({
          where: getPublicArticleWhere({
            ...ownerWhere,
            [Op.and]: [{ id: { [Op.in]: pageIds } }],
          }),
          include: [getArticleScheduleInclude(), { model: Country }],
        })
      : [];
    const articlesById = new Map(
      articles.map((article) => [article.id, article]),
    );

    return {
      total: rankedIds.length,
      totalPages: Math.ceil(rankedIds.length / pageSize),
      currentPage: page,
      pageSize,
      data: pageIds.map((id) => articlesById.get(id)).filter(Boolean),
    };
  }

  async getArticleBySearchTerm(
    name,
    page,
    pageSize,
    includeScheduled = false,
    ownerId = null,
  ) {
    if (!includeScheduled) {
      return this.searchPublicArticles(
        name,
        Math.max(1, page),
        Math.max(1, pageSize),
        ownerId,
      );
    }

    const limit = pageSize;
    const offset = (page - 1) * pageSize;

    try {
      const searchTermWithoutLastLetter = `%${name.slice(0, -1)}%`;
      const searchWhere = {
        ...(ownerId ? { userId: ownerId } : {}),
        [Op.or]: [
          {
            title: {
              [Op.like]: searchTermWithoutLastLetter,
            },
          },
          {
            metatags: {
              [Op.like]: searchTermWithoutLastLetter,
            },
          },
        ],
      };

      const articles = await db.models.Article.findAndCountAll({
        limit: limit,
        offset: offset,
        include: [
          { model: db.models.ArticleReview, as: "review" },
          getArticleScheduleInclude(),
          {
            model: db.models.Country,
          },
        ],
        where: searchWhere,
      });

      return {
        total: articles.count,
        totalPages: Math.ceil(articles.count / pageSize),
        currentPage: page,
        pageSize: pageSize,
        data: articles.rows,
      };
    } catch (error) {
      console.log(error);
      return `not found places starting with name ${name}`;
    }
  }

  async updateOrCreateTopCountryArticle(article_id) {
    try {
      const article = await db.models.Article.findByPk(article_id);

      if (!article) {
        return "Article not found";
      } else {
        const countryId = article.toJSON().countryId;
        console.log(countryId);

        if (!countryId) {
          return "Article country not found";
        } else {
          const existingArticle =
            await db.models.Article_ArticleSpecialType.findOne({
              where: {
                articleSpecialTypeId: 2,
              },
              include: {
                model: db.models.Article,
                where: {
                  countryId: countryId,
                },
              },
            });

          let response = null;

          if (existingArticle) {
            const oldTopArticleId = existingArticle.toJSON().article.id;

            response = await db.models.Article_ArticleSpecialType.update(
              { articleId: article_id },
              {
                where: { articleId: oldTopArticleId, articleSpecialTypeId: 2 },
              },
            );
          } else {
            console.log("ne postoji");

            response = await db.models.Article_ArticleSpecialType.create({
              articleId: article_id,
              articleSpecialTypeId: 2,
            });
          }

          console.log(response);
          return article;
        }
      }
    } catch (error) {
      console.log(error);
      return [];
    }
  }

  async updateOrCreateTopPlaceArticle(article_id) {
    const transaction = await db.sequelize.transaction();

    try {
      const article = await db.models.Article.findByPk(article_id, {
        transaction,
      });

      if (!article) {
        await transaction.rollback();
        return "Article not found";
      }
      if (!article.placeId) {
        await transaction.rollback();
        return "Article place not found";
      }

      await db.models.Place.update(
        { featured_article_id: null },
        { where: { featured_article_id: article.id }, transaction },
      );

      await db.models.Place.update(
        { featured_article_id: article.id },
        { where: { id: article.placeId }, transaction },
      );

      await transaction.commit();
      return article;
    } catch (error) {
      await transaction.rollback();
      console.log(error);
      return null;
    }
  }

  async updateOrCreateTopHomepageArticles(article_ids, special_type_id) {
    console.log(Array.isArray(article_ids));

    try {
      console.log(special_type_id);

      const existingArticles =
        await db.models.Article_ArticleSpecialType.findAndCountAll({
          where: {
            articleSpecialTypeId: special_type_id,
          },
        });

      if (
        special_type_id == 4 ||
        special_type_id == 5 ||
        special_type_id == 1 ||
        special_type_id == 3
      ) {
        const valuesToAdd = article_ids.filter(
          (value) =>
            !existingArticles.rows.some((item) => item.articleId === value),
        );

        const valuesToRemove = [];

        existingArticles.rows.map((row) => {
          const articleIdToCheck = row.toJSON().articleId;

          if (!article_ids.includes(articleIdToCheck)) {
            valuesToRemove.push(row.toJSON().articleId);
          }
        });

        console.log(valuesToRemove);
        console.log(valuesToAdd);

        valuesToRemove.map(async (currRemoveValue, index) => {
          await db.models.Article_ArticleSpecialType.update(
            {
              articleId: valuesToAdd[index],
              articleSpecialTypeId: special_type_id,
            },
            {
              where: {
                articleId: currRemoveValue,
                articleSpecialTypeId: special_type_id,
              },
            },
          );
        });
      }

      return { article_ids: article_ids, special_type_id: special_type_id };
    } catch (error) {
      console.log(error.message);
      return [];
    }
  }

  async patchArticle(
    id,
    title,
    subtitle,
    description,
    metatags,
    main_image_url,
    date_written,
    date_updated,
    article_type_id,
    user_id,
    country_id,
    place_id,
    airport_city_id,
    is_far_destination,
    is_tips_featured,
    domago_partner_enabled,
    publish_at,
    publish_timezone,
    notify_subscribers_on_publish,
    existingTransaction,
    myTravelMapEnabled,
  ) {
    console.log("patchArticle");

    const transaction =
      existingTransaction || (await db.sequelize.transaction());

    try {
      const articleToUpdate = await db.models.Article.findByPk(id, {
        transaction,
      });

      if (!articleToUpdate) {
        if (!existingTransaction) await transaction.rollback();
        return "Article not found";
      }

      const normalizedArticleTypeId = Number(article_type_id);
      const shouldBeTipsFeatured =
        (await isTipsArticleType(normalizedArticleTypeId, transaction)) &&
        parseBooleanValue(is_tips_featured);

      if (shouldBeTipsFeatured) {
        await this.resetOtherTipsFeaturedArticles(
          normalizedArticleTypeId,
          id,
          transaction,
        );
      }

      await db.models.Article.update(
        {
          title: title,
          subtitle: subtitle,
          description: description,
          metatags: metatags,
          main_image_url: main_image_url,
          date_written: date_written,
          date_updated: date_updated || null,
          articleTypeId: normalizedArticleTypeId,
          userId: normalizeNullableId(user_id) || articleToUpdate.userId,
          countryId: normalizeNullableId(country_id),
          placeId: normalizeNullableId(place_id),
          airportCityId: normalizeNullableId(airport_city_id),
          isFarDestination: parseBooleanValue(is_far_destination),
          isTipsFeatured: shouldBeTipsFeatured,
          ...(myTravelMapEnabled !== undefined && {
            myTravelMapEnabled: parseBooleanValue(myTravelMapEnabled),
          }),
        },
        {
          where: { id: id },
          transaction,
        },
      );

      if (
        hasSchedulePayload(
          publish_at,
          publish_timezone,
          notify_subscribers_on_publish,
        )
      ) {
        const schedulePayload = normalizeSchedulePayload(
          id,
          publish_at,
          publish_timezone,
          notify_subscribers_on_publish,
        );

        const existingSchedule = await db.models.ArticleSchedule.findOne({
          where: {
            articleId: id,
          },
          transaction,
        });

        if (existingSchedule) {
          await existingSchedule.update(schedulePayload, { transaction });
        } else {
          await db.models.ArticleSchedule.create(schedulePayload, {
            transaction,
          });
        }
      }

      const updatedArticle = await db.models.Article.findByPk(id, {
        include: [getArticleScheduleInclude()],
        transaction,
      });

      if (domago_partner_enabled !== undefined)
        await setDomagoPartnerState(id, domago_partner_enabled, transaction);
      if (!existingTransaction) await transaction.commit();

      console.log("updatedArticle", updatedArticle);

      return updatedArticle;
    } catch (error) {
      if (!existingTransaction) await transaction.rollback();
      console.log(error);
      return null;
    }
  }

  async deleteArticle(id, transaction) {
    try {
      const article = await db.models.Article.findByPk(id, { transaction });

      if (!article) {
        return null;
      }

      await db.models.Place.update(
        { featured_article_id: null },
        { where: { featured_article_id: id }, transaction },
      );

      await db.models.Article.destroy({
        where: { id: id },
        transaction,
      });

      return article;
    } catch (error) {
      console.log(error);
      return null;
    }
  }

  async deleteTopCountryArticle(id) {
    try {
      const article = await db.models.Article.findByPk(id, {
        attributes: ["countryId"],
      });

      if (!article) {
        return null;
      }

      await db.models.Article_ArticleSpecialType.destroy({
        where: {
          articleId: id,
          articleSpecialTypeId: 2,
        },
      });

      return article.countryId;
    } catch (error) {
      console.log(error);
      return null;
    }
  }

  async deleteTopPlaceArticle(id) {
    try {
      const [updatedCount] = await db.models.Place.update(
        { featured_article_id: null },
        { where: { featured_article_id: id } },
      );

      return updatedCount > 0;
    } catch (error) {
      console.log(error);
      return false;
    }
  }
}

export default new ArticleService();
