import express from "express";
import { UniqueConstraintError } from "sequelize";
import db from "../models/index.js";
import {
  getArticleScheduleInclude,
  getPublicArticleWhere,
} from "../services/articleService.js";
import { createPartnerOrderEmailSender } from "../services/emailService.js";
import {
  createCommentFormToken,
  verifyCommentSubmission,
} from "../utils/commentFormToken.js";
import {
  buildOffer,
  deliveryMode,
  emailAddress,
  orderError,
  orderMessage,
  priceOrder,
  validateOrder,
} from "../services/myTravelMapOrder.js";

const missing = () => orderError(404, "Ponuda trenutno nije dostupna.");
const scope = (id) => `my-travel-map:${id}`;
const localDispatches = new Map();
const rates = new Map();
const windowMs = 10 * 60 * 1000;
const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, rate] of rates) if (rate.until <= now) rates.delete(key);
  for (const [key, dispatch] of localDispatches) {
    if (
      dispatch.status !== "pending" &&
      now - dispatch.created > 2 * 60 * 60 * 1000
    )
      localDispatches.delete(key);
  }
}, windowMs);
cleanup.unref();

function limitOrders(req, res, next) {
  const key = req.ip;
  const now = Date.now();
  const current = rates.get(key);
  const rate =
    current?.until > now ? current : { count: 0, until: now + windowMs };
  if (++rate.count > 30 || (!current && rates.size >= 10000)) {
    res.set("Retry-After", String(Math.ceil((rate.until - now) / 1000)));
    return res
      .status(429)
      .json({ error: "Previše pokušaja. Pokušajte ponovno kasnije." });
  }
  rates.set(key, rate);
  next();
}

async function readOffer(id, transaction) {
  const { Config, Product, ProductImage } = db.myTravelMap;
  const article = await db.models.Article.findOne({
    attributes: ["id", "title", "slug"],
    include: [{ ...getArticleScheduleInclude(), attributes: [] }],
    where: getPublicArticleWhere({ id, myTravelMapEnabled: true }),
    transaction,
  });
  if (!article) return null;
  const config = await Config.findByPk(1, { transaction });
  if (!config?.is_active || !emailAddress.test(config.order_email)) return null;
  const products = await Product.findAll({
    where: { is_active: true },
    order: [
      ["sort_order", "ASC"],
      ["id", "ASC"],
    ],
    transaction,
  });
  if (!products.length) return null;
  let images = [];
  try {
    images = await ProductImage.findAll({
      where: { product_id: products.map(({ id }) => id) },
      order: [
        ["sort_order", "ASC"],
        ["id", "ASC"],
      ],
      transaction,
    });
  } catch (error) {
    // The original cover still works during a rolling deployment.
    if (error.original?.code !== "ER_NO_SUCH_TABLE") throw error;
  }
  const offer = buildOffer(
    config,
    products,
    createCommentFormToken(scope(id)),
    images,
  );
  return offer && { article, config, offer };
}

function respond(handler, mode) {
  return async (req, res) => {
    try {
      const id = Number(req.params.articleId);
      if (!Number.isSafeInteger(id) || id < 1) throw missing();
      await handler(req, res, id, mode);
    } catch (error) {
      if (error.status)
        return res.status(error.status).json({ error: error.message });
      console.error("My Travel Map request failed", error.name);
      return res.status(503).json({
        error: "Narudžbenica trenutno nije dostupna. Pokušajte kasnije.",
      });
    }
  };
}

function existingDispatch(res, dispatch, id, mode) {
  if (dispatch.article_id === id && dispatch.status === "sent") {
    return res.json({ orderId: dispatch.id, simulated: mode === "mock" });
  }
  const unknown = dispatch.status === "unknown";
  return res.status(409).json({
    error: unknown
      ? `Slanje narudžbe #${dispatch.id} nije potvrđeno. Provjerite status s partnerom prije ponovnog naručivanja.`
      : "Narudžba se već obrađuje. Pričekajte i pokušajte ponovno s ovim obrascem.",
  });
}

async function submitOrder(req, res, id, mode, sendEmail) {
  const { Dispatch } = db.myTravelMap;
  if (!req.is("application/json"))
    throw orderError(415, "Nepodržan format narudžbe.");
  const order = validateOrder(req.body);
  const live = mode === "live";
  const lookup = () =>
    live ? Dispatch.findByPk(order.id) : localDispatches.get(order.id);
  const existing = await lookup();
  if (existing) return existingDispatch(res, existing, id, mode);

  if (req.body.website !== undefined && req.body.website !== "")
    throw orderError(400, "Provjerite podatke obrasca.");
  const current = await db.sequelize.transaction((transaction) =>
    readOffer(id, transaction),
  );
  if (!current) throw missing();
  const { article, config, offer } = current;
  const token = verifyCommentSubmission(req.body, scope(id));
  if (!token || token.tooFast) {
    return res.status(422).json({
      error:
        "Obrazac je osvježen. Provjerite podatke i ponovno potvrdite narudžbu.",
      offer,
    });
  }
  const price = priceOrder(order, offer);
  if (!price) {
    return res.status(409).json({
      error:
        "Ponuda se promijenila. Pregledajte aktualne proizvode i iznos te ponovno potvrdite narudžbu.",
      offer,
    });
  }

  const data = { id: order.id, article_id: id, status: "pending" };
  let dispatch;
  if (live) {
    try {
      dispatch = await Dispatch.create(data);
    } catch (error) {
      if (!(error instanceof UniqueConstraintError)) throw error;
      const duplicate = await lookup();
      if (!duplicate) throw error;
      return existingDispatch(res, duplicate, id, mode);
    }
  } else {
    const duplicate = localDispatches.get(order.id);
    if (duplicate) return existingDispatch(res, duplicate, id, mode);
    dispatch = { ...data, created: Date.now() };
    localDispatches.set(order.id, dispatch);
  }

  const setStatus = async (status) => {
    if (live) await dispatch.update({ status });
    else dispatch.status = status;
  };

  try {
    if (mode !== "mock")
      await sendEmail(
        config.order_email,
        `${mode === "local-email" ? "[LOKALNI TEST] " : ""}[${offer.partnerName.replace(/[\r\n]/g, " ")}] Nova narudžba #${order.id}`,
        orderMessage(order, price, offer, article),
      );
  } catch (error) {
    // A lost delivery response may leave the mail accepted. Keep its reservation.
    if (
      error.code === "EAUTH" ||
      (error.responseCode >= 400 && error.responseCode <= 599)
    ) {
      if (live) await dispatch.destroy();
      else localDispatches.delete(order.id);
      throw orderError(
        503,
        "Slanje nije uspjelo. Podaci su zadržani i možete pokušati ponovno.",
      );
    }
    await setStatus("unknown");
    return existingDispatch(res, dispatch, id, mode);
  }
  await setStatus("sent");
  res.json({ orderId: order.id, simulated: mode === "mock" });
}

export function createMyTravelMapRouter({
  env = process.env,
  sendEmail = createPartnerOrderEmailSender(env),
  localEmail = false,
} = {}) {
  const router = express.Router();
  const mode = deliveryMode(env, localEmail);
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  router.get(
    "/:articleId",
    respond(async (req, res, id) => {
      const current = await db.sequelize.transaction((transaction) =>
        readOffer(id, transaction),
      );
      if (!current) throw missing();
      res.json(current.offer);
    }, mode),
  );
  router.post(
    "/:articleId/orders",
    limitOrders,
    respond(
      (req, res, id, mode) => submitOrder(req, res, id, mode, sendEmail),
      mode,
    ),
  );
  return router;
}

export default createMyTravelMapRouter({
  localEmail: process.argv.includes("--my-travel-map-email"),
});
