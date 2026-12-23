import { Router } from "express";
import controller from "../controllers/subscriberController.js";
import { verifyToken } from "../middleware/jwt_verify.js";
import { requireAdmin } from "../middleware/articleAccess.js";

const router = new Router();
const admin = [verifyToken, requireAdmin];

router.get("/", admin, controller.getSubscribers);
router.post("/", controller.addSubscriber);
router.get("/no-pagination", admin, controller.getSubscribersNoPagination);
router.get("/unsubscribe", controller.unsubscribeUser);

router.delete("/:id", admin, controller.deleteSubscriber);
router.post("/send-newsletter", admin, controller.sendNewsletter);

// GET /api/v1/subscribers/new-subscribers-previous-period

/**
 * @openapi
 *  '/api/v1/subscribers/new-subscribers-previous-period':
 *  get:
 *      summary: Get subscriber statistics
 *      tags:
 *        - Subscribers
 *      description: Returns statistics about number of new subscribers in last 30, 7 and 3 days and 24 hours.
 *      responses:
 *          200:
 *              description: A JSON object with data about number of new subscribers in previous period of time.
 *              content:
 *                  application/json:
 *                      schema:
 *                          $ref: '#/components/schemas/SubscriberStats'
 *          404:
 *              description: Subscriber data not found.
 *              content:
 *                  application/json:
 *                      schema:
 *                          $ref: '#/components/schemas/SubscribersNotFoundResponse'
 *          500:
 *              description: Error fetching subscriber data because of server
 *              content:
 *                  application/json:
 *                      schema:
 *                          $ref: '#/components/schemas/ServerErrorResponse'
 */
router.get(
  "/new-subscribers-previous-period",
  admin,
  controller.getNewSubscribersInPreviousPeriod
);

export default router;
