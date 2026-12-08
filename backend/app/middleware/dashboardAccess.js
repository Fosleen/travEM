import { verifyToken } from "./jwt_verify.js";
import { requireAdmin } from "./articleAccess.js";

// Public reading/subscription/comment routes remain public. Every other write
// requires an administrator, except content operations checked for ownership.
export function dashboardAccess(req, res, next) {
  const path = req.path;
  const read = req.method === "GET" || req.method === "HEAD";
  const publicWrite =
    req.method === "POST" &&
    (path === "/login" ||
      path === "/subscribers" ||
      path === "/subscribers/" ||
      /^\/articles\/\d+\/comments(?:\/\d+\/replies)?\/?$/.test(path) ||
      /^\/articles\/\d+\/destination-poll\/vote\/?$/.test(path) ||
      /^\/my-travel-map\/\d+\/orders\/?$/.test(path) ||
      /^\/comments\/\d+\/like\/?$/.test(path) ||
      path === "/honeymoon/inquiries");
  const publicUnlike =
    req.method === "DELETE" && /^\/comments\/\d+\/like\/?$/.test(path);
  // Express matches routes case-insensitively; the other rules stay strict so odd casing falls through to admin only.
  const privateRead =
    /\/(admin|pending)(\/|$)/i.test(path) ||
    /^\/subscribers(?:\/?$|\/(?:no-pagination|new-subscribers-previous-period))/i.test(
      path,
    );
  if (publicWrite || publicUnlike || (read && !privateRead)) return next();
  const authorContent =
    /^\/(articles|sections|section-images|gallery-images|videos)(?:\/\d+)?\/?$/.test(
      path,
    ) ||
    /^\/articles\/\d+\/submit-review\/?$/.test(path) ||
    /^\/articles\/\d+\/destination-poll\/manage\/?$/.test(path);
  verifyToken(req, res, () =>
    authorContent ? next() : requireAdmin(req, res, next),
  );
}
