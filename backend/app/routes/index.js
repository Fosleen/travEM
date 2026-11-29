import { Router } from "express";
import climate from "./climateRoute.js";
import dealFinder from "./dealFinderRoute.js";
import homepage from "./homepageRoute.js";
import footer from "./footerRoute.js";
import articleType from "./articleTypeRoute.js";
import article from "./articleRoute.js";
import section from "./sectionRoute.js";
import { login, register } from "../middleware/auth.js";
import place from "./placeRoute.js";
import country from "./countryRoute.js";
import continent from "./continentRoute.js";
import sectionIcon from "./sectionIconRoute.js";
import galleryImage from "./galleryImageRoute.js";
import sectionImage from "./sectionImageRoute.js";
import visaInfo from "./visaInfoRoute.js";
import characteristic from "./characteristicRoute.js";
import specificity from "./specificityRoute.js";
import color from "./colorRoute.js";
import characteristicIcon from "./characteristicIconRoute.js";
import specificityImage from "./specificityImageRoute.js";
import specificityItem from "./specificityItemRoute.js";
import video from "./videoRoute.js";
import affiliate from "./affiliateRoute.js";
import airportCity from "./airportCityRoute.js";
import { verifyToken } from "../middleware/jwt_verify.js";
import { dashboardAccess } from "../middleware/dashboardAccess.js";
import { requireAdmin } from "../middleware/articleAccess.js";
import { listUsers, addUser } from "../controllers/userController.js";
import subscriber from "./subscriberRoute.js";
import newsletter from "./newsletterRoute.js";
import placeBestTimeToVisit from "./placeBestTimeToVisitRoute.js";
import countryBestTimeToVisit from "./countryBestTimeToVisitRoute.js";
import countryLanguage from "./countryLanguageRoute.js";
import articleComment from "./articleCommentRoute.js";
import airplaneTicketPromo from "./airplaneTicketPromoRoute.js";
import popupContent from "./popupContentRoute.js";
import footerPartner from "./footerPartnerRoute.js";
import myTravelMap from "./myTravelMapRoute.js";
import domagoPartnerBanner from "./domagoPartnerBannerRoute.js";
import honeymoon from "./honeymoonRoute.js";

const router = new Router();
router.use(dashboardAccess);
router.get("/me", verifyToken, (req, res) =>
  res.json({
    id: req.user.id,
    username: req.user.username,
    is_admin: Number(req.user.is_admin),
  }),
);
router.get("/users", verifyToken, requireAdmin, listUsers);
router.post("/users", verifyToken, requireAdmin, addUser);
router.use("/admin/deal-finder", dealFinder);
router.use("/admin/climate", climate);

router.use("/homepage", homepage);
router.use("/footer", footer);
router.use("/article-types", articleType);
router.use("/articles", article);
router.use("/comments", articleComment);
router.use("/airplane-ticket-promo", airplaneTicketPromo);
router.use("/sections", section);
router.use("/section-icons", sectionIcon);
router.use("/gallery-images", galleryImage);
router.use("/section-images", sectionImage);
router.use("/visa-info", visaInfo);
router.use("/characteristics", characteristic);
router.use("/specificities", specificity);
router.use("/colors", color);
router.use("/characteristic-icons", characteristicIcon);
router.use("/specificity-items", specificityItem);
router.use("/specificity-images", specificityImage);

router.use("/register", verifyToken, requireAdmin, register);
router.use("/login", login);
router.use("/places", place);
router.use("/countries", country);
router.use("/continents", continent);
router.use("/videos", video);
router.use("/affiliates", affiliate);
router.use("/airport-cities", airportCity);
router.use("/subscribers", subscriber);
router.use("/admin/newsletters", newsletter);
router.use("/popup-content", popupContent);
router.use("/footer-partners", footerPartner);
router.use("/my-travel-map", myTravelMap);
router.use("/domago-partner-banner", domagoPartnerBanner);
router.use("/honeymoon", honeymoon);

router.use("/place-best-time-to-visit", placeBestTimeToVisit);
router.use("/country-best-time-to-visit", countryBestTimeToVisit);
router.use("/country-language", countryLanguage);

export default router;
