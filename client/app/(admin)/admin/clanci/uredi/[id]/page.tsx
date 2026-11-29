// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
"use client";
import { getArticleScheduleHoursError } from "@/utils/articleSchedule";
import ArticleSchedulePicker from "@/components/admin/organisms/ArticleSchedulePicker";
import ArticleDestinationPollEditor from "@/components/admin/organisms/ArticleDestinationPollEditor";
import { articlePollForSave } from "@/utils/articlePoll.mjs";
import { articlePollApi } from "@/utils/articlePollApi";
import ArticleReadMoreSuggestions from "@/components/admin/organisms/ArticleReadMoreSuggestions";
import {
  isReadMoreSection,
  orderReadMoreSections,
} from "@/utils/articleReadMore.mjs";

import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import DealDraftActions from "@/components/admin/organisms/DealDraftActions";
import "./EditArticle.scss";
import { Fragment, useEffect, useRef, useState } from "react";
import {
  Article,
  ArticleType,
  CountriesData,
  GalleryImage,
  PlacesData,
  SectionIconsData,
  SectionImage,
} from "@/common/types";
import Modal from "@/components/atoms/Modal";
import { ErrorMessage, Field, FieldArray, Form, Formik } from "formik";
import Input from "@/components/atoms/Input";
import Textarea from "@/components/admin/atoms/Textarea";
import Dropdown from "@/components/atoms/Dropdown";
import { Plus, Trash, X } from "@phosphor-icons/react";
import AdvancedDropdown from "@/components/admin/atoms/AdvancedDropdown";
import Button from "@/components/atoms/Button";
import ToggleSwitch from "@/components/admin/atoms/ToggleSwitch";
import Swal from "sweetalert2";
import { notifyFailure, notifySuccess } from "@/components/atoms/Toast/Toast";
import {
  createTopCountryArticle,
  createTopPlaceArticle,
  deleteArticleById,
  getArticleById,
  getFavoriteArticleByCountry,
  removeTopCountryArticle,
  removeTopPlaceArticle,
  updateArticle,
} from "@/utils/article";
import { addSection, deleteSection, updateSection } from "@/utils/sections";
import { addSectionImage, deleteSectionImage } from "@/utils/sectionImages";
import { addGalleryImage, deleteGalleryImage } from "@/utils/galleryImages";
import { addVideo, updateVideo, deleteVideo } from "@/utils/videos";
import AdvancedEditor from "@/components/atoms/AdvancedEditor";
import UnsavedChangesGuard, {
  confirmDiscardChanges,
} from "@/components/admin/atoms/UnsavedChangesGuard";
import {
  getSubscribersWithoutPagination,
  sendNewsletterToSubscribers,
} from "@/utils/subscribers";
import SectionActions from "@/components/admin/atoms/SectionActions/SectionActions";
import {
  ARTICLE_TYPE_AIRPLANE_TICKET_ID,
  ARTICLE_TYPE_DESTINATION_ID,
  getTipsArticleTypeTitle,
  isTipsArticleType,
} from "@/utils/articleTypeHelpers";
import {
  addArticleSection,
  createEmptyArticleSection,
  deleteArticleSection,
  getSectionIconUrl,
  getSelectedSectionIcon,
  insertArticleSectionAfter,
  moveArticleSection,
} from "@/utils/sectionFormHelpers";
import {
  addArticleFormImage,
  addMetatag,
  articleValidationSchema,
  deleteArticleFormImage,
  deleteMetatag,
  fetchArticleFormOptions,
  fetchArticlePlaces,
  hasMainArticleImage,
  navigateToArticles,
  toggleDialog,
} from "@/utils/articleFormHelpers";
import {
  isBestTimeToVisitSectionIcon,
  isCountryLanguageSectionIcon,
  isEntryRequirementsSectionIcon,
} from "@/utils/sectionSpecialFeatures";
import { parseBooleanValue } from "@/utils/parseBooleanValue";
import {
  formatDateTimeInTimeZone,
  formatDateTimeLocalInput,
  getArticleScheduleTimeZoneOptions,
  getBrowserTimeZone,
  getScheduleStatus,
  ZAGREB_TIME_ZONE,
  zonedDateTimeLocalToUtcIso,
} from "@/utils/articleSchedule";
import { useDashboardUser } from "@/context/DashboardUserContext";
import ArticleAuthorHelp from "@/components/admin/organisms/ArticleAuthorHelp";
import { articleReviewAction } from "@/utils/articleReview";
import ArticleReviewPanel from "@/components/admin/organisms/ArticleReviewPanel";
import AffiliateLinksEditor from "@/components/admin/organisms/AffiliateLinksEditor/AffiliateLinksEditor";
import {
  getAffiliatePartners,
  mergeArticleAffiliateLinks,
  persistAffiliatePartners,
  saveArticleAffiliateLinks,
} from "@/utils/affiliateLinks";

const EditArticle = () => {
  const params = useParams();
  const router = useRouter();
  const { isAdmin } = useDashboardUser();
  const id = params?.id as string;

  const [articleTypes, setArticleTypes] = useState<ArticleType | string>("");
  const [airportCities, setAirportCities] = useState("");
  const [article, setArticle] = useState<Article | string>("");
  const [countries, setCountries] = useState<CountriesData | string>("");
  const [places, setPlaces] = useState<PlacesData | string>("");
  const [sectionIcons, setSectionIcons] = useState<SectionIconsData | string>(
    "",
  );
  const [affiliateLinks, setAffiliateLinks] = useState([]);
  const [selectedCountryId, setSelectedCountryId] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [modalInputValue, setModalInputValue] = useState("");
  const [imageHeightValue, setImageHeightValue] = useState("");
  const [imageWidthValue, setImageWidthValue] = useState("");

  const [imageType, setImageType] = useState<string | null>(null);
  const [sectionSelected, setSectionSelected] = useState<number>(0);
  const [mainArticleImage, setMainArticleImage] = useState<string>("");
  const [sectionImages, setSectionImages] = useState<
    Array<Array<SectionImage>>
  >([]);
  const [otherArticleImages, setOtherArticleImages] = useState([]);
  const [isSubmitClicked, setIsSubmitClicked] = useState(false);

  const [isMainCountryPostChecked, setIsMainCountryPostChecked] =
    useState(false);
  const [isMainCountryPost, setIsMainCountryPost] = useState(false);
  const [isMainPlacePostChecked, setIsMainPlacePostChecked] = useState(false);
  const [isMainPlacePost, setIsMainPlacePost] = useState(false);
  const [isFarDestinationChecked, setIsFarDestinationChecked] = useState(false);
  const [isTipsFeaturedChecked, setIsTipsFeaturedChecked] = useState(false);
  const [isDomagoPartnerChecked, setIsDomagoPartnerChecked] = useState(false);
  const [myTravelMapEnabled, setMyTravelMapEnabled] = useState(false);
  const [shouldUpdateArticleDate, setShouldUpdateArticleDate] = useState(false);
  const [isScheduleChecked, setIsScheduleChecked] = useState(false);
  const [scheduleDateTime, setScheduleDateTime] = useState("");
  const [scheduleTimezone, setScheduleTimezone] =
    useState(getBrowserTimeZone());
  const [notifySubscribersOnPublish, setNotifySubscribersOnPublish] =
    useState(false);

  const handleSave = async (values: any, reviewDecision?: object) => {
    console.log("=== HANDLE SAVE STARTED ===");
    setIsSubmitClicked(true);

    if (!hasMainArticleImage(mainArticleImage)) {
      console.log("❌ Image validation failed");
      return;
    }

    console.log("✅ Images validated");
    const canEditSchedule =
      !isAdmin || getScheduleStatus(article).className === "scheduled";
    const publishAt =
      canEditSchedule && isScheduleChecked
        ? zonedDateTimeLocalToUtcIso(scheduleDateTime, scheduleTimezone)
        : null;
    const shouldSendSchedulePayload = canEditSchedule;

    if (canEditSchedule && isScheduleChecked && !publishAt) {
      notifyFailure("Odaberite datum i vrijeme zakazane objave.");
      return;
    }

    if (publishAt && new Date(publishAt).getTime() <= Date.now()) {
      notifyFailure("Zakazana objava mora biti u budućnosti.");
      return;
    }

    const scheduleError =
      canEditSchedule && isScheduleChecked
        ? getArticleScheduleHoursError(scheduleDateTime, scheduleTimezone)
        : "";
    if (scheduleError) {
      notifyFailure(scheduleError);
      return;
    }

    const result = await Swal.fire({
      title: "Jeste li sigurni?",
      text: !isAdmin
        ? "Poslat ćete izmjene članka administratoru na pregled."
        : article.review?.status !== "approved" && article.review
          ? "Spremit ćete izmjene članka za pregled."
          : article.is_deal_draft
            ? "Spremit ćete izmjene nacrta. Članak ostaje skriven javnosti."
            : isScheduleChecked
              ? "Spremit ćete izmjene i zakazati objavu članka"
              : "Objavit ćete ovaj uređeni članak",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#2BAC82",
      cancelButtonColor: "#AC2B2B",
      cancelButtonText: "Odustani",
      confirmButtonText: !isAdmin
        ? "Pošalji na pregled"
        : reviewDecision
          ? "Spremi i potvrdi odluku"
          : "Spremi izmjene",
    });

    console.log("Swal result:", result);

    if (!result.isConfirmed) {
      console.log("❌ User cancelled");
      return;
    }

    try {
      console.log("=== STARTING UPDATE PROCESS ===");

      let metatagsString = "";
      values.metatags.forEach(
        (el, index) =>
          (metatagsString += `${index !== 0 ? ", " : ""}${el.metatag_text}`),
      );
      console.log("Metatags string:", metatagsString);

      const dateString = new Date().toJSON().slice(0, 10);
      const todaysDate = new Date(dateString);

      console.log("1️⃣ Updating main article...", {
        id: article.id,
        title: values.article_title,
        subtitle: values.article_subtitle,
        description: values.article_description,
        metatags: metatagsString,
        mainArticleImage,
        article_type: values.article_type,
        article_country: values.article_country,
        article_place: values.article_place,
        article_airport_city_id: values.article_airport_city_id,
        is_far_destination: isFarDestinationChecked,
        is_tips_featured:
          isTipsArticleType(values.article_type) && isTipsFeaturedChecked,
      });

      const articleResponse = await updateArticle(
        article.id,
        values.article_title,
        values.article_subtitle,
        values.article_description,
        metatagsString,
        mainArticleImage,
        article.date_written,
        shouldUpdateArticleDate ? todaysDate : article.date_updated || null,
        values.article_type,
        values.article_country,
        values.article_place,
        values.article_airport_city_id,
        isFarDestinationChecked,
        isTipsArticleType(values.article_type) && isTipsFeaturedChecked,
        isDomagoPartnerChecked,
        shouldSendSchedulePayload ? publishAt : undefined,
        shouldSendSchedulePayload ? scheduleTimezone : undefined,
        shouldSendSchedulePayload
          ? (!isAdmin || isScheduleChecked) && notifySubscribersOnPublish
          : undefined,
        isAdmin ? myTravelMapEnabled : undefined,
      );

      console.log("✅ Article updated:", articleResponse);

      if (isAdmin && affiliateLinks.length > 0) {
        const persistedAffiliateLinks =
          await persistAffiliatePartners(affiliateLinks);
        setAffiliateLinks(persistedAffiliateLinks);
        await saveArticleAffiliateLinks(article.id, persistedAffiliateLinks);
      }

      console.log(
        "2️⃣ Updating sections...",
        values.sections.length,
        "sections",
      );

      if (Number(values.article_type) === 2 && articlePollForSave(values))
        await articlePollApi(
          `${article.id}/destination-poll/manage`,
          articlePollForSave(values),
          true,
        );
      await Promise.all(
        orderReadMoreSections(values.sections, sectionImages).map(
          async ({ section: el, sourceIndex }, index) => {
            console.log(
              `   Section ${index + 1}:`,
              el.section_id ? "UPDATE" : "CREATE",
            );

            if (el.section_id) {
              const sectionResponse = await updateSection(
                el.section_id,
                el.section_text,
                el.section_subtitle,
                index + 1,
                el.section_url_title,
                el.section_url_link,
                el.section_icon,
                Boolean(el.show_visa_info),
                Boolean(el.show_best_time_to_visit),
                Boolean(el.show_country_language),
              );

              console.log(
                `   ✅ Section ${index + 1} updated:`,
                sectionResponse,
              );

              const newImages =
                sectionImages[sourceIndex]?.filter((img) => !img.id) || [];
              console.log(
                `   Adding ${newImages.length} new images to section ${index + 1}`,
              );

              await Promise.all(
                newImages.map(async (image: SectionImage) => {
                  const imgResponse = await addSectionImage(
                    image.url,
                    el.section_id,
                    image.width,
                    image.height,
                  );
                  console.log(`   ✅ Image added:`, imgResponse);
                  return imgResponse;
                }),
              );
            } else {
              const response = await addSection(
                el.section_text,
                el.section_subtitle,
                index + 1,
                el.section_url_title,
                el.section_url_link,
                el.section_icon,
                article.id,
                Boolean(el.show_visa_info),
                Boolean(el.show_best_time_to_visit),
                Boolean(el.show_country_language),
              );

              console.log(`   ✅ Section ${index + 1} created:`, response);

              const newImages = sectionImages[sourceIndex] || [];
              console.log(
                `   Adding ${newImages.length} images to new section`,
              );

              await Promise.all(
                newImages.map(async (image: SectionImage) => {
                  const imgResponse = await addSectionImage(
                    image.url,
                    response.id,
                    image.width,
                    image.height,
                  );
                  console.log(`   ✅ Image added to new section:`, imgResponse);
                  return imgResponse;
                }),
              );
            }
          },
        ),
      );

      console.log("✅ All sections updated");

      const removedSections = article.sections
        .map((section) => section.id)
        .filter(
          (sectionId) =>
            !values.sections.some(
              (section) => section.section_id === sectionId,
            ),
        );

      console.log("3️⃣ Deleting removed sections:", removedSections);

      await Promise.all(
        removedSections.map(async (id: number) => {
          const deleteResponse = await deleteSection(id);
          console.log(`   ✅ Section ${id} deleted:`, deleteResponse);
          return deleteResponse;
        }),
      );

      console.log("✅ Removed sections deleted");

      const removedSectionImages = article.sections.flatMap(
        (originalSection) => {
          const currentSectionIndex = values.sections.findIndex(
            (section: any) => section.section_id === originalSection.id,
          );

          if (currentSectionIndex === -1) {
            return [];
          }

          const currentImagesForSection =
            sectionImages[currentSectionIndex] || [];

          return originalSection.section_images
            .map((image: SectionImage) => image.id)
            .filter(
              (imageId: number) =>
                !currentImagesForSection.some(
                  (img: SectionImage) => img.id === imageId,
                ),
            );
        },
      );

      const flatRemovedImages = removedSectionImages;
      console.log("4️⃣ Deleting removed section images:", flatRemovedImages);

      await Promise.all(
        flatRemovedImages.map(async (id: number) => {
          const deleteResponse = await deleteSectionImage(id);
          console.log(`   ✅ Section image ${id} deleted:`, deleteResponse);
          return deleteResponse;
        }),
      );

      console.log("✅ Removed section images deleted");

      const newGalleryImages = otherArticleImages.filter((img) => !img.id);
      console.log("5️⃣ Adding new gallery images:", newGalleryImages.length);

      await Promise.all(
        newGalleryImages.map(async (image: GalleryImage) => {
          const imgResponse = await addGalleryImage(
            image.url,
            article.id,
            image.height,
            image.width,
          );
          console.log(`   ✅ Gallery image added:`, imgResponse);
          return imgResponse;
        }),
      );

      console.log("✅ Gallery images added");

      const removedGalleryImages = article.gallery_images
        .map((image: GalleryImage) => image.id)
        .filter(
          (imageId) => !otherArticleImages.some((img) => img.id === imageId),
        );

      console.log("6️⃣ Deleting removed gallery images:", removedGalleryImages);

      await Promise.all(
        removedGalleryImages.map(async (id: number) => {
          const deleteResponse = await deleteGalleryImage(id);
          console.log(`   ✅ Gallery image ${id} deleted:`, deleteResponse);
          return deleteResponse;
        }),
      );

      console.log("✅ Gallery images deleted");

      console.log("7️⃣ Handling top country article...");
      console.log("   isMainCountryPostChecked:", isMainCountryPostChecked);
      console.log("   isMainCountryPost:", isMainCountryPost);

      if (isAdmin && isMainCountryPostChecked) {
        console.log("   Creating top country article...");
        const topResponse = await createTopCountryArticle(id);
        console.log("   ✅ Top country article created:", topResponse);
      } else if (isAdmin && isMainCountryPost) {
        console.log("   Removing top country article...");
        const removeResponse = await removeTopCountryArticle(id);
        console.log("   ✅ Top country article removed:", removeResponse);
      }

      console.log("✅ Top country article handled");

      if (isAdmin && isMainPlacePostChecked && values.article_place) {
        await createTopPlaceArticle(id);
      } else if (isAdmin && isMainPlacePost) {
        await removeTopPlaceArticle(id);
      }

      console.log("Handling video...");
      const hasVideo =
        values.article_video && values.article_video.trim() !== "";
      const existingVideo = article.video;

      if (hasVideo && existingVideo) {
        console.log("   Updating existing video...", existingVideo.id);
        await updateVideo(existingVideo.id, values.article_video);
        console.log("   ✅ Video updated");
      } else if (hasVideo && !existingVideo) {
        console.log("   Adding new video...");
        await addVideo(values.article_video, article.id, null, null);
        console.log("   ✅ Video added");
      } else if (!hasVideo && existingVideo) {
        console.log("   Deleting existing video...", existingVideo.id);
        await deleteVideo(existingVideo.id);
        console.log("   ✅ Video deleted");
      } else {
        console.log("   No video changes needed");
      }

      if (!isAdmin) await articleReviewAction(article.id, "submit-review");
      if (isAdmin && reviewDecision)
        await articleReviewAction(article.id, "review", reviewDecision);
      console.log("=== UPDATE COMPLETE ===");
      router.push("/admin/clanci");
      notifySuccess(
        !isAdmin
          ? "Izmjene su poslane na pregled."
          : reviewDecision
            ? "Odluka o članku je spremljena."
            : "Uspješno uređen članak!",
      );
    } catch (error) {
      console.error("❌ ERROR in handleSave:", error);
      console.error("Error details:", {
        message: error.message,
        stack: error.stack,
        name: error.name,
      });
      notifyFailure("Došlo je do pogreške prilikom uređivanja članka.");
    }
  };

  const resendNewsletter = async () => {
    if (article.is_deal_draft) {
      notifyFailure("Deal Finder nacrt još nije odobren za objavu.");
      return;
    }
    const result = await Swal.fire({
      title: "Jeste li sigurni?",
      text: "Poslat ćete newsletter svim pretplatnicima.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#2BAC82",
      cancelButtonColor: "#AC2B2B",
      cancelButtonText: "Odustani",
      confirmButtonText: "Da, pošalji!",
    });

    if (result.isConfirmed) {
      try {
        const subscribers = await getSubscribersWithoutPagination();
        const articleDataMapped = {
          id: article.id,
          article_title: article.title,
          article_subtitle: article.subtitle,
          article_description: article.description,
          mainArticleImage: article.main_image_url,
          article_type_id: article.articleTypeId,
        };
        const newsletterResult = await sendNewsletterToSubscribers(
          subscribers,
          articleDataMapped,
        );
        notifySuccess(
          newsletterResult.result?.queued
            ? "Newsletter je dodan u red slanja. Napredak je dostupan u pregledu newslettera."
            : "Newsletter uspješno poslan pretplatnicima!",
        );
      } catch (error) {
        console.error("Error sending newsletter:", error);
        notifyFailure("Došlo je do pogreške prilikom slanja newslettera.");
      }
    }
  };

  const handleCancel = async () => {
    if (await confirmDiscardChanges()) navigateToArticles(router);
  };

  const handleDeleteSection = (arrayHelpers, sectionIndex) => {
    deleteArticleSection(arrayHelpers, setSectionImages, sectionIndex);
  };

  const handleAddSection = (arrayHelpers) => {
    addArticleSection(arrayHelpers, setSectionImages, {
      ...createEmptyArticleSection({
        includeId: true,
        includeSectionId: true,
        includeOrder: true,
      }),
      form_key: crypto.randomUUID(),
    });
  };

  const handleDeleteImage = (
    type: string,
    itemIndex?: number,
    sectionIndex?: number,
  ) => {
    deleteArticleFormImage({
      type,
      itemIndex,
      sectionIndex,
      setMainArticleImage,
      setOtherArticleImages,
      setSectionImages,
      setImageType,
      emptyMainImageValue: null,
    });
  };

  const handleAddImage = () => {
    addArticleFormImage({
      imageType,
      modalInputValue,
      imageWidthValue,
      imageHeightValue,
      sectionSelected,
      setMainArticleImage,
      setOtherArticleImages,
      setSectionImages,
      setModalInputValue,
      setImageHeightValue,
      setImageWidthValue,
      includeOtherImageDimensions: true,
      includeSectionImageId: true,
      emptySectionImageDimensionValue: null,
    });
  };

  const fetchData = async () => {
    try {
      console.log("Fetching data for article ID:", id);
      if (id) {
        const {
          articleTypesData,
          countriesData,
          sectionIconsData,
          airportsData,
        } = await fetchArticleFormOptions();
        const articleData = await getArticleById(parseInt(id), true);
        let partners = [];
        try {
          partners = isAdmin ? await getAffiliatePartners() : [];
        } catch (error) {
          console.warn("Affiliate tables are not installed yet.", error);
        }

        let isSetAsMainCountryPost = null;

        if (articleData.countryId) {
          isSetAsMainCountryPost = await getFavoriteArticleByCountry(
            articleData.countryId,
            true,
          );
        }

        setArticleTypes(articleTypesData);
        setCountries(countriesData);
        setSectionIcons(sectionIconsData);
        if (articleData.error) throw new Error("Članak nije dostupan.");
        setArticle(articleData);
        setAffiliateLinks(
          mergeArticleAffiliateLinks(
            partners,
            articleData.affiliate_links,
            false,
          ),
        );
        setMainArticleImage(articleData.main_image_url);
        setIsMainCountryPostChecked(isSetAsMainCountryPost?.id == id);
        setIsMainCountryPost(isSetAsMainCountryPost?.id == id);
        const isSetAsMainPlacePost =
          Number(
            articleData.place?.featured_article_id ??
              articleData.place?.featuredArticleId,
          ) === Number(id);
        setIsMainPlacePostChecked(isSetAsMainPlacePost);
        setIsMainPlacePost(isSetAsMainPlacePost);
        setSelectedCountryId(articleData.countryId || "");
        setIsFarDestinationChecked(Boolean(articleData.isFarDestination));
        setIsTipsFeaturedChecked(parseBooleanValue(articleData.isTipsFeatured));
        setIsDomagoPartnerChecked(
          parseBooleanValue(articleData.domagoPartnerEnabled),
        );
        setMyTravelMapEnabled(
          parseBooleanValue(articleData.myTravelMapEnabled),
        );
        const schedule = articleData.article_schedule;
        const isScheduledArticle =
          schedule?.publish_at &&
          new Date(schedule.publish_at).getTime() > Date.now();

        setIsScheduleChecked(isScheduledArticle);
        setScheduleTimezone(schedule?.publish_timezone || getBrowserTimeZone());
        setScheduleDateTime(
          isScheduledArticle && schedule?.publish_at
            ? formatDateTimeLocalInput(
                schedule.publish_at,
                schedule.publish_timezone || getBrowserTimeZone(),
              )
            : "",
        );
        setNotifySubscribersOnPublish(
          Boolean(schedule?.notify_subscribers_on_publish),
        );
        setSectionImages(
          articleData.sections.map((section) => section.section_images),
        );
        setOtherArticleImages(articleData.gallery_images);
        setAirportCities(airportsData);
      }
    } catch (error) {
      console.error("Error occured while fetching data:", error);
    }
  };

  const fetchPlacesData = async () => {
    const placesData = await fetchArticlePlaces(selectedCountryId);
    setPlaces(placesData);
  };

  useEffect(() => {
    if (id) {
      fetchData();
    }
  }, [id]);

  useEffect(() => {
    if (selectedCountryId) {
      fetchPlacesData();
    }
  }, [selectedCountryId]);

  const handleDeleteArticleById = () => {
    Swal.fire({
      title: `DESTRUKTIVNA RADNJA!\nJeste li sigurni da želite izbrisati članak ${article?.title}`,
      text: "Izbrisat ćete ovaj članak zauvijek!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#2BAC82",
      cancelButtonColor: "#AC2B2B",
      cancelButtonText: "Odustani",
      confirmButtonText: "Da, izbriši!",
    }).then(async (result) => {
      if (result.isConfirmed && article) {
        await deleteArticleById(article.id);

        router.push("/admin/clanci");
        notifySuccess("Uspješno izbrisan članak!");
      }
    });
  };

  if (
    !isAdmin &&
    article &&
    (!article.review || article.review.status === "approved")
  )
    return (
      <div>
        <h2>{article.title}</h2>
        <p>Članak je odobren. Daljnje izmjene radi administrator.</p>
        <Button onClick={() => router.push("/admin/clanci")}>
          Natrag na članke
        </Button>
      </div>
    );

  return (
    <div>
      <>
        <div className="edit-article-container">
          {isAdmin && article && <DealDraftActions articleId={article.id} />}
          <div className="edit-article-header">
            <h2>Uredi članak</h2>

            <Button
              red
              disabled={!article}
              onClick={() => {
                handleDeleteArticleById();
              }}
            >
              IZBRIŠI ČLANAK
            </Button>
          </div>

          {articleTypes && countries && article ? (
            <Formik
              initialValues={{
                article_title: article.title,
                article_subtitle: article.subtitle,
                article_description: article.description,
                article_video: article.video ? article.video.url : "",
                article_type: article.articleTypeId,
                article_country: article.countryId || null,
                article_place: article.placeId || null,
                article_airport_city_id: article.airportCityId || null,
                metatags: article.metatags.split(",").map((tag) => ({
                  metatag_text: tag.trim(),
                })),
                sections: article.sections
                  ? article.sections.map((el) => ({
                      form_key: `existing-section-${el.id}`,
                      read_more_only: isReadMoreSection(
                        {
                          section_text: el.text,
                          section_subtitle: el.subtitle,
                          section_url_title: el.link_title,
                          section_url_link: el.link_url,
                          section_icon: el.sectionIconId,
                          show_visa_info: el.show_visa_info,
                          show_best_time_to_visit: el.show_best_time_to_visit,
                          show_country_language: el.show_country_language,
                        },
                        el.section_images || [],
                      ),
                      section_id: el.id,
                      section_subtitle: el.subtitle,
                      section_text: el.text,
                      section_url_title: el.link_title,
                      section_url_link: el.link_url,
                      section_icon: el.sectionIconId,
                      show_visa_info:
                        parseBooleanValue(el.show_visa_info) ||
                        parseBooleanValue(el.showVisaInfo),
                      show_best_time_to_visit:
                        parseBooleanValue(el.show_best_time_to_visit) ||
                        parseBooleanValue(el.showBestTimeToVisit),
                      show_country_language:
                        parseBooleanValue(el.show_country_language) ||
                        parseBooleanValue(el.showCountryLanguage),
                    }))
                  : [],
              }}
              validationSchema={articleValidationSchema}
              onSubmit={(values) => handleSave(values)}
              enableReinitialize={true}
            >
              {({ values, setFieldValue, isSubmitting }) => (
                <Form className="edit-article-form">
                  <UnsavedChangesGuard active={!isSubmitting} />
                  <div className="edit-article-inputs">
                    <div className="edit-article-input">
                      <Field
                        name="article_title"
                        type="text"
                        as={Input}
                        label="Naslov članka *"
                        placeholder={
                          isAdmin
                            ? "Unesi naslov..."
                            : "Unesite naslov - najviše 100 znakova"
                        }
                        maxLength={100}
                      />
                      {!isAdmin && <ArticleAuthorHelp field="title" />}
                      <ErrorMessage
                        name="article_title"
                        component="div"
                        className="error-message"
                      />
                    </div>

                    <div className="edit-article-input">
                      <Field
                        name="article_subtitle"
                        as={Input}
                        label="Podnaslov članka *"
                        placeholder={
                          isAdmin
                            ? "Opis članka u par riječi..."
                            : "1 do max 3 pojma - kratki CTA"
                        }
                      />
                      {!isAdmin && <ArticleAuthorHelp field="subtitle" />}
                      <ErrorMessage
                        name="article_subtitle"
                        component="div"
                        className="error-message"
                      />
                    </div>

                    <div className="edit-article-input">
                      <Field
                        name="article_description"
                        type="text"
                        as={Textarea}
                        value={values.article_description}
                        rows={4}
                        label="Opis članka *"
                        placeholder={
                          isAdmin
                            ? "Opis članka u nekoliko rečenica..."
                            : "Kratak uvod i poziv na čitanje - najviše 100 znakova"
                        }
                        maxLength={100}
                      />
                      {!isAdmin && <ArticleAuthorHelp field="description" />}
                      <ErrorMessage
                        name="article_description"
                        component="div"
                        className="error-message"
                      />
                    </div>

                    <div className="edit-article-dropdowns">
                      <div className="edit-article-input">
                        <Dropdown
                          hardcodedValue={
                            "Odaberi u kojem će se meniju prikazivat"
                          }
                          options={articleTypes}
                          value={values.article_type}
                          onChange={(value) => {
                            setFieldValue("article_type", value);
                            setFieldValue("article_airport_city_id", null);
                            setFieldValue("article_place", null);
                            setFieldValue("article_country", null);
                            setSelectedCountryId("");

                            values.sections.forEach(
                              (_section: any, index: number) => {
                                setFieldValue(
                                  `sections.${index}.show_visa_info`,
                                  false,
                                );
                                setFieldValue(
                                  `sections.${index}.show_best_time_to_visit`,
                                  false,
                                );
                                setFieldValue(
                                  `sections.${index}.show_country_language`,
                                  false,
                                );
                              },
                            );

                            if (value != ARTICLE_TYPE_AIRPLANE_TICKET_ID) {
                              setIsFarDestinationChecked(false);
                            }

                            if (value != ARTICLE_TYPE_DESTINATION_ID) {
                              setIsMainCountryPostChecked(false);
                              setIsMainCountryPost(false);
                            }

                            if (!isTipsArticleType(value)) {
                              setIsTipsFeaturedChecked(false);
                            }
                          }}
                          label="Vrsta članka *"
                        />
                        <ErrorMessage
                          name="article_type"
                          component="div"
                          className="error-message"
                        />
                      </div>

                      <Field
                        name="article_video"
                        as={Input}
                        label="Videozapis (opcionalno) "
                        placeholder={"Unesi link videa"}
                      />
                      {!isAdmin && <ArticleAuthorHelp field="video" />}

                      {values.article_type == ARTICLE_TYPE_DESTINATION_ID && (
                        <>
                          <div className="edit-article-input">
                            <Field
                              name="article_country"
                              type="text"
                              as={AdvancedDropdown}
                              label="Država članka (opcionalno)"
                              hardcodedValue="Odaberi državu o kojoj se radi..."
                              options={countries}
                              onChange={(value) => {
                                if (!value) {
                                  setFieldValue("article_country", null);
                                  setFieldValue("article_place", null);
                                  setSelectedCountryId("");

                                  values.sections.forEach(
                                    (_section: any, index: number) => {
                                      setFieldValue(
                                        `sections.${index}.show_visa_info`,
                                        false,
                                      );
                                      setFieldValue(
                                        `sections.${index}.show_best_time_to_visit`,
                                        false,
                                      );
                                      setFieldValue(
                                        `sections.${index}.show_country_language`,
                                        false,
                                      );
                                    },
                                  );

                                  return;
                                }

                                setFieldValue("article_country", value.id);
                                setSelectedCountryId(value.id);
                              }}
                              selectedValue={values.article_country}
                              imageAttribute="flag_image_url"
                              filter
                              images
                            />
                            <ErrorMessage
                              name="article_country"
                              component="div"
                              className="error-message"
                            />
                          </div>

                          {values.article_country != "" &&
                            values.article_country &&
                            places && (
                              <Field
                                name="article_place"
                                type="text"
                                as={AdvancedDropdown}
                                label="Mjesto članka (opcionalno)"
                                hardcodedValue="Odaberi grad ili mjesto o kojem se radi"
                                options={places}
                                onChange={(value) => {
                                  setFieldValue(
                                    "article_place",
                                    value ? value.id : null,
                                  );
                                }}
                                selectedValue={values.article_place}
                                filter
                              />
                            )}
                        </>
                      )}

                      {values.article_type == ARTICLE_TYPE_AIRPLANE_TICKET_ID &&
                        airportCities && (
                          <div className="edit-article-airport-row">
                            <div className="edit-article-input">
                              <Field
                                name="article_airport_city_id"
                                type="text"
                                as={AdvancedDropdown}
                                label="Aerodrom *"
                                hardcodedValue="Odaberi aerodrom iz kojeg se kreće..."
                                options={airportCities}
                                onChange={(value) => {
                                  setFieldValue(
                                    "article_airport_city_id",
                                    value ? value.id : null,
                                  );
                                }}
                                selectedValue={values.article_airport_city_id}
                                imageAttribute="flag_url"
                                images
                              />
                              <ErrorMessage
                                name="article_airport_city_id"
                                component="div"
                                className="error-message"
                              />
                            </div>

                            <div className="edit-article-airport-toggle">
                              <div className="edit-article-toggle-item">
                                <ToggleSwitch
                                  name={"far-destination"}
                                  description={"Daleka destinacija?"}
                                  value={isFarDestinationChecked}
                                  setter={() =>
                                    setIsFarDestinationChecked(
                                      !isFarDestinationChecked,
                                    )
                                  }
                                />
                              </div>
                            </div>
                          </div>
                        )}
                    </div>

                    {values.article_type == ARTICLE_TYPE_DESTINATION_ID &&
                      values.article_country != "" &&
                      values.article_country && (
                        <Button
                          red
                          onClick={() => {
                            setSelectedCountryId(null);
                            setFieldValue("article_country", null);
                            setFieldValue("article_place", null);

                            values.sections.forEach(
                              (_section: any, index: number) => {
                                setFieldValue(
                                  `sections.${index}.show_visa_info`,
                                  false,
                                );
                                setFieldValue(
                                  `sections.${index}.show_best_time_to_visit`,
                                  false,
                                );
                                setFieldValue(
                                  `sections.${index}.show_country_language`,
                                  false,
                                );
                              },
                            );
                          }}
                        >
                          ukloni odabranu državu i grad
                        </Button>
                      )}
                  </div>

                  <div className="edit-article-images-container">
                    {mainArticleImage ? (
                      <div
                        className="edit-article-image"
                        onClick={() => {
                          handleDeleteImage("main");
                        }}
                      >
                        <div className="edit-article-image-remove-icon">
                          <X size={32} color="#e70101" weight="bold" />
                        </div>
                        <img
                          src={mainArticleImage}
                          alt={`image-error-${mainArticleImage}`}
                        />
                      </div>
                    ) : (
                      <div
                        className="edit-article-item"
                        onClick={() => {
                          toggleDialog(dialogRef);
                          setImageType("main");
                        }}
                      >
                        <Plus size={32} color="#616161" weight="bold" />
                      </div>
                    )}
                  </div>

                  {isSubmitClicked &&
                    (mainArticleImage == "" || !mainArticleImage) && (
                      <p className="error-message">Obavezno polje!</p>
                    )}

                  <p>* naslovna slika mora biti horizontalne orijentacije</p>

                  <div>
                    <h6>Odlomci</h6>

                    {!isAdmin && <ArticleAuthorHelp field="sections" />}
                    <FieldArray
                      name="sections"
                      render={(arrayHelpers) => {
                        const sections = values.sections;

                        return (
                          <div className="edit-article-sections-container">
                            {sections && sections.length > 0
                              ? sections.map((section, index) => {
                                  if (
                                    isReadMoreSection(
                                      section,
                                      sectionImages[index] || [],
                                    )
                                  )
                                    return null;
                                  const selectedIcon = getSelectedSectionIcon(
                                    sectionIcons,
                                    section.section_icon,
                                  );
                                  const selectedIconUrl =
                                    getSectionIconUrl(selectedIcon);
                                  const isEntryRequirementsIconSelected =
                                    isEntryRequirementsSectionIcon(
                                      selectedIcon,
                                    );
                                  const isBestTimeToVisitIconSelected =
                                    isBestTimeToVisitSectionIcon(selectedIcon);
                                  const isCountryLanguageIconSelected =
                                    isCountryLanguageSectionIcon(selectedIcon);

                                  const isSpecialFeatureIconSelected =
                                    isEntryRequirementsIconSelected ||
                                    isBestTimeToVisitIconSelected ||
                                    isCountryLanguageIconSelected;

                                  const canShowVisaInfoToggle =
                                    isEntryRequirementsIconSelected &&
                                    values.article_type ==
                                      ARTICLE_TYPE_DESTINATION_ID &&
                                    values.article_country;

                                  const canShowBestTimeToVisitToggle =
                                    isBestTimeToVisitIconSelected &&
                                    values.article_type ==
                                      ARTICLE_TYPE_DESTINATION_ID &&
                                    values.article_country;

                                  const canShowCountryLanguageToggle =
                                    isCountryLanguageIconSelected &&
                                    values.article_type ==
                                      ARTICLE_TYPE_DESTINATION_ID &&
                                    values.article_country;

                                  return (
                                    <fieldset
                                      key={
                                        section.form_key ||
                                        section.section_id ||
                                        `section-${index}`
                                      }
                                      className="edit-article-section"
                                    >
                                      <legend>Odlomak {index + 1}</legend>

                                      <SectionActions
                                        index={index}
                                        total={sections.length}
                                        onInsertBelow={() =>
                                          insertArticleSectionAfter(
                                            arrayHelpers,
                                            setSectionImages,
                                            index,
                                            {
                                              ...createEmptyArticleSection({
                                                includeSectionId: true,
                                              }),
                                              form_key: crypto.randomUUID(),
                                            },
                                          )
                                        }
                                        onMoveUp={() =>
                                          moveArticleSection(
                                            arrayHelpers,
                                            setSectionImages,
                                            index,
                                            index - 1,
                                          )
                                        }
                                        onMoveDown={() =>
                                          moveArticleSection(
                                            arrayHelpers,
                                            setSectionImages,
                                            index,
                                            index + 1,
                                          )
                                        }
                                      />

                                      <div className="edit-article-section-top">
                                        <div className="edit-article-section-top-item">
                                          <Field
                                            name={`sections.${index}.section_subtitle`}
                                            type="text"
                                            as={Input}
                                            label="Podnaslov odlomka (opcionalno)"
                                            placeholder="Unesi podnaslov odlomka..."
                                          />
                                        </div>

                                        <div
                                          className={`edit-article-section-top-item ${
                                            isSpecialFeatureIconSelected
                                              ? "is-special-entry-requirements"
                                              : ""
                                          }`}
                                        >
                                          <Field
                                            type="text"
                                            as={AdvancedDropdown}
                                            hardcodedValue="Odaberi..."
                                            label="Vrsta ikone"
                                            name={`sections.${index}.section_icon`}
                                            options={sectionIcons}
                                            onChange={(
                                              value: SectionIconsData,
                                            ) => {
                                              if (!value) {
                                                setFieldValue(
                                                  `sections.${index}.section_icon`,
                                                  null,
                                                );
                                                setFieldValue(
                                                  `sections.${index}.show_visa_info`,
                                                  false,
                                                );
                                                setFieldValue(
                                                  `sections.${index}.show_best_time_to_visit`,
                                                  false,
                                                );
                                                setFieldValue(
                                                  `sections.${index}.show_country_language`,
                                                  false,
                                                );
                                                return;
                                              }

                                              const isEntryRequirementsIcon =
                                                isEntryRequirementsSectionIcon(
                                                  value,
                                                );
                                              const isBestTimeToVisitIcon =
                                                isBestTimeToVisitSectionIcon(
                                                  value,
                                                );
                                              const isCountryLanguageIcon =
                                                isCountryLanguageSectionIcon(
                                                  value,
                                                );

                                              setFieldValue(
                                                `sections.${index}.section_icon`,
                                                value.id,
                                              );

                                              if (!isEntryRequirementsIcon) {
                                                setFieldValue(
                                                  `sections.${index}.show_visa_info`,
                                                  false,
                                                );
                                              }

                                              if (!isBestTimeToVisitIcon) {
                                                setFieldValue(
                                                  `sections.${index}.show_best_time_to_visit`,
                                                  false,
                                                );
                                              }

                                              if (!isCountryLanguageIcon) {
                                                setFieldValue(
                                                  `sections.${index}.show_country_language`,
                                                  false,
                                                );
                                              }
                                            }}
                                            selectedValue={
                                              values.sections[index]
                                                .section_icon
                                            }
                                            filter={false}
                                            images={true}
                                          />
                                        </div>
                                      </div>

                                      {isEntryRequirementsIconSelected && (
                                        <div className="edit-article-special-feature-panel">
                                          <div className="edit-article-special-feature-header">
                                            {selectedIconUrl && (
                                              <img
                                                src={selectedIconUrl}
                                                alt="Ikonica uvjeta ulaska"
                                              />
                                            )}

                                            <div>
                                              <strong>
                                                Posebni blok za uvjete ulaska
                                              </strong>
                                              <p>
                                                Ova ikonica može prikazati
                                                interaktivni blok u kojem
                                                čitatelj sam bira svoje
                                                državljanstvo i provjerava treba
                                                li mu osobna, putovnica ili
                                                viza.
                                              </p>
                                            </div>
                                          </div>

                                          {canShowVisaInfoToggle ? (
                                            <div className="edit-article-special-feature-toggle">
                                              <ToggleSwitch
                                                name={`show-visa-info-${index}`}
                                                description={
                                                  "Prikaži uvjete ulaska u državu u ovom odlomku"
                                                }
                                                value={Boolean(
                                                  section.show_visa_info,
                                                )}
                                                setter={() =>
                                                  setFieldValue(
                                                    `sections.${index}.show_visa_info`,
                                                    !section.show_visa_info,
                                                  )
                                                }
                                              />

                                              <p>
                                                Ako označite ovu opciju,
                                                VisaInfo blok će se prikazati
                                                iznad teksta ovog odlomka na
                                                stranici članka.
                                              </p>
                                            </div>
                                          ) : (
                                            <p className="edit-article-special-feature-warning">
                                              Za prikaz uvjeta ulaska članak
                                              mora biti vezan uz državu. Prvo
                                              odaberite vrstu članka
                                              “Destinacija” i državu članka.
                                            </p>
                                          )}
                                        </div>
                                      )}

                                      {isBestTimeToVisitIconSelected && (
                                        <div className="edit-article-special-feature-panel">
                                          <div className="edit-article-special-feature-header">
                                            {selectedIconUrl && (
                                              <img
                                                src={selectedIconUrl}
                                                alt="Ikonica najboljeg vremena za posjet"
                                              />
                                            )}

                                            <div>
                                              <strong>
                                                Posebni blok za najbolje vrijeme
                                                za posjet
                                              </strong>
                                              <p>
                                                Ova ikonica može prikazati
                                                interaktivni blok koji čitatelju
                                                pokazuje najbolje mjesece za
                                                posjet. Ako je članak vezan uz
                                                grad, prikazat će se podaci za
                                                grad. Ako je vezan samo uz
                                                državu, prikazat će se podaci za
                                                državu.
                                              </p>
                                            </div>
                                          </div>

                                          {canShowBestTimeToVisitToggle ? (
                                            <div className="edit-article-special-feature-toggle">
                                              <ToggleSwitch
                                                name={`show-best-time-to-visit-${index}`}
                                                description={
                                                  "Prikaži najbolje vrijeme za posjet u ovom odlomku"
                                                }
                                                value={Boolean(
                                                  section.show_best_time_to_visit,
                                                )}
                                                setter={() =>
                                                  setFieldValue(
                                                    `sections.${index}.show_best_time_to_visit`,
                                                    !section.show_best_time_to_visit,
                                                  )
                                                }
                                              />

                                              <p>
                                                Ako označite ovu opciju, blok
                                                najboljeg vremena za posjet
                                                prikazat će se iznad teksta ovog
                                                odlomka na stranici članka.
                                              </p>
                                            </div>
                                          ) : (
                                            <p className="edit-article-special-feature-warning">
                                              Za prikaz najboljeg vremena za
                                              posjet članak mora biti vezan uz
                                              državu. Ako odaberete i grad,
                                              prikazat će se gradska varijanta
                                              bloka.
                                            </p>
                                          )}
                                        </div>
                                      )}

                                      {isCountryLanguageIconSelected && (
                                        <div className="edit-article-special-feature-panel">
                                          <div className="edit-article-special-feature-header">
                                            {selectedIconUrl && (
                                              <img
                                                src={selectedIconUrl}
                                                alt="Ikonica korisnih fraza i jezika"
                                              />
                                            )}

                                            <div>
                                              <strong>
                                                Posebni blok za jezik i korisne
                                                fraze
                                              </strong>
                                              <p>
                                                Ova ikonica može prikazati
                                                interaktivni blok s osnovnim
                                                korisnim frazama za državu
                                                članka. Čitatelji mogu vidjeti
                                                najvažnije izraze za putovanje,
                                                poput pozdrava, zahvale i
                                                osnovnih riječi.
                                              </p>
                                            </div>
                                          </div>

                                          {canShowCountryLanguageToggle ? (
                                            <div className="edit-article-special-feature-toggle">
                                              <ToggleSwitch
                                                name={`show-country-language-${index}`}
                                                description={
                                                  "Prikaži jezik i korisne fraze u ovom odlomku"
                                                }
                                                value={Boolean(
                                                  section.show_country_language,
                                                )}
                                                setter={() =>
                                                  setFieldValue(
                                                    `sections.${index}.show_country_language`,
                                                    !section.show_country_language,
                                                  )
                                                }
                                              />

                                              <p>
                                                Ako označite ovu opciju,
                                                CountryLanguage blok prikazat će
                                                se iznad teksta ovog odlomka na
                                                stranici članka.
                                              </p>
                                            </div>
                                          ) : (
                                            <p className="edit-article-special-feature-warning">
                                              Za prikaz jezika i korisnih fraza
                                              članak mora biti vezan uz državu.
                                              Prvo odaberite vrstu članka
                                              “Destinacija” i državu članka.
                                            </p>
                                          )}
                                        </div>
                                      )}

                                      <div className="edit-article-input">
                                        <Field
                                          name={`sections[${index}].section_text`}
                                          label="Tekst odlomka *"
                                          as={AdvancedEditor}
                                        />
                                        <ErrorMessage
                                          name={`sections[${index}].section_text`}
                                          component="div"
                                          className="error-message"
                                        />
                                      </div>

                                      <div className="edit-article-section-bottom">
                                        <Field
                                          type="text"
                                          name={`sections.${index}.section_url_title`}
                                          as={Input}
                                          label="Naslov poveznice (opcionalno)"
                                          placeholder="Unesi naslov poveznice..."
                                        />

                                        <Field
                                          type="text"
                                          name={`sections.${index}.section_url_link`}
                                          as={Input}
                                          label="Poveznica (opcionalno)"
                                          placeholder="Unesi link poveznice..."
                                        />
                                      </div>

                                      <div className="edit-article-bottom-container">
                                        <div className="edit-article-images-container">
                                          {sectionImages &&
                                            (sectionImages[index] || []).map(
                                              (el, imageIndex) => (
                                                <div
                                                  key={imageIndex}
                                                  className="edit-article-image"
                                                  onClick={() => {
                                                    handleDeleteImage(
                                                      "section",
                                                      imageIndex,
                                                      index,
                                                    );
                                                  }}
                                                >
                                                  <div className="edit-article-image-remove-icon">
                                                    <X
                                                      size={32}
                                                      color="#e70101"
                                                      weight="bold"
                                                    />
                                                  </div>
                                                  {el.url && (
                                                    <img
                                                      src={el.url}
                                                      alt="img-error"
                                                    />
                                                  )}
                                                </div>
                                              ),
                                            )}

                                          {(sectionImages[index] || []).length <
                                            2 && (
                                            <div
                                              className="edit-article-item"
                                              onClick={() => {
                                                toggleDialog(dialogRef);
                                                setImageType("section");
                                                setSectionSelected(index);
                                              }}
                                            >
                                              <Plus
                                                size={32}
                                                color="#616161"
                                                weight="bold"
                                              />
                                            </div>
                                          )}
                                        </div>

                                        <Button
                                          type="button"
                                          red
                                          onClick={() => {
                                            handleDeleteSection(
                                              arrayHelpers,
                                              index,
                                            );
                                          }}
                                        >
                                          izbriši odlomak
                                        </Button>
                                      </div>

                                      <p>
                                        * Ako uz odlomak dodajete jednu sliku,
                                        ona mora biti horizontalne orijentacije.
                                        Ako dodajete dvije slike, obje moraju
                                        biti vertikalne orijentacije.
                                      </p>
                                    </fieldset>
                                  );
                                })
                              : null}

                            <Button
                              type="button"
                              primary
                              onClick={() => {
                                handleAddSection(arrayHelpers);
                              }}
                            >
                              dodaj odlomak
                            </Button>
                          </div>
                        );
                      }}
                    />
                  </div>

                  <ArticleDestinationPollEditor articleId={article.id} />
                  <ArticleReadMoreSuggestions
                    airportCities={airportCities}
                    sectionImages={sectionImages}
                    setSectionImages={setSectionImages}
                    articleId={article.id}
                  />
                  <div className="edit-article-gallery-container">
                    <h6>Preostale fotografije na članku:</h6>

                    <div className="edit-article-images-container">
                      {otherArticleImages &&
                        otherArticleImages.map((el, index) => (
                          <div
                            className="edit-article-image"
                            onClick={() => {
                              handleDeleteImage("other", index);
                            }}
                            key={index}
                          >
                            <div className="edit-article-image-remove-icon">
                              <X size={32} color="#e70101" weight="bold" />
                            </div>
                            {el.url && <img src={el.url} alt="img-error" />}
                          </div>
                        ))}

                      <div
                        className="edit-article-item"
                        onClick={() => {
                          toggleDialog(dialogRef);
                          setImageType("other");
                        }}
                      >
                        <Plus size={32} color="#616161" weight="bold" />
                      </div>
                    </div>
                  </div>

                  {isAdmin && (
                    <AffiliateLinksEditor
                      value={affiliateLinks}
                      onChange={setAffiliateLinks}
                    />
                  )}

                  <div className="edit-metatags-wrapper">
                    <div className="edit-metatag-outer-container">
                      <FieldArray
                        name="metatags"
                        render={(arrayHelpersMetatag) => {
                          const metatags = values.metatags;

                          return (
                            <div className="edit-metatags-container">
                              <div className="edit-metatag-header">
                                <h6>Meta oznake</h6>
                                <p>SEO meta oznake pišu se odvojene zarezom.</p>

                                <Button
                                  type="button"
                                  circle
                                  onClick={() => {
                                    addMetatag(arrayHelpersMetatag);
                                  }}
                                >
                                  +
                                </Button>
                              </div>

                              {metatags && metatags.length > 0
                                ? metatags.map((_metatags, index) => (
                                    <Fragment key={index}>
                                      <div className="edit-metatag-row">
                                        <Field
                                          name={`metatags.${index}.metatag_text`}
                                          type="text"
                                          as={Input}
                                          label=""
                                          placeholder="Unesi meta oznaku..."
                                        />

                                        <div
                                          onClick={() => {
                                            deleteMetatag(
                                              arrayHelpersMetatag,
                                              index,
                                            );
                                          }}
                                        >
                                          <Trash color="#AC2B2B" size={32} />
                                        </div>
                                      </div>

                                      <ErrorMessage
                                        name={`metatags.${index}.metatag_text`}
                                        component="div"
                                        className="error-message"
                                      />
                                    </Fragment>
                                  ))
                                : null}
                            </div>
                          );
                        }}
                      />
                    </div>
                  </div>

                  <div className="edit-article-toggle-container">
                    {isAdmin &&
                      selectedCountryId &&
                      values.article_type == ARTICLE_TYPE_DESTINATION_ID && (
                        <div className="edit-article-toggle-item">
                          <ToggleSwitch
                            name={"main-country-post"}
                            description={"Postavi kao glavni članak države"}
                            value={isMainCountryPostChecked}
                            setter={setIsMainCountryPostChecked}
                          />
                        </div>
                      )}

                    {isAdmin &&
                      values.article_place &&
                      values.article_type == ARTICLE_TYPE_DESTINATION_ID && (
                        <div className="add-article-toggle-item">
                          <ToggleSwitch
                            name={"main-place-post"}
                            description={"Postavi kao glavni članak mjesta"}
                            value={isMainPlacePostChecked}
                            setter={setIsMainPlacePostChecked}
                          />
                        </div>
                      )}

                    {isAdmin && isTipsArticleType(values.article_type) && (
                      <div className="edit-article-toggle-item edit-article-toggle-item-highlight">
                        <ToggleSwitch
                          name={"tips-featured"}
                          description={`Postavi kao istaknuti članak rubrike ${getTipsArticleTypeTitle(
                            values.article_type,
                          )}`}
                          value={isTipsFeaturedChecked}
                          setter={() =>
                            setIsTipsFeaturedChecked(!isTipsFeaturedChecked)
                          }
                        />

                        <p>
                          Ako označite ovu opciju, ovaj članak će biti prikazan
                          kao istaknuti članak za rubriku{" "}
                          {getTipsArticleTypeTitle(values.article_type)}.
                        </p>
                      </div>
                    )}

                    {isAdmin && (
                      <div className="edit-article-toggle-item">
                        <ToggleSwitch
                          name={"domago-partner"}
                          description={"Partner banner"}
                          value={isDomagoPartnerChecked}
                          setter={setIsDomagoPartnerChecked}
                        />
                        <ToggleSwitch
                          name="my-travel-map-partner"
                          description="My Travel Map Partner Integration"
                          value={myTravelMapEnabled}
                          setter={setMyTravelMapEnabled}
                        />
                      </div>
                    )}

                    <div className="edit-article-toggle-item">
                      <ToggleSwitch
                        name={"update-article-date"}
                        description={"Označi članak kao ažuriran danas"}
                        value={shouldUpdateArticleDate}
                        setter={setShouldUpdateArticleDate}
                      />
                    </div>
                  </div>

                  {(!isAdmin ||
                    getScheduleStatus(article).className === "scheduled") && (
                    <div className="edit-article-schedule-container">
                      <ToggleSwitch
                        name={"schedule-article"}
                        description={"Zakaži objavu članka"}
                        value={isScheduleChecked}
                        setter={() => setIsScheduleChecked(!isScheduleChecked)}
                      />

                      <div className="edit-article-schedule-status">
                        <span>Status: {getScheduleStatus(article).label}</span>
                        <span>
                          Zagreb:{" "}
                          {formatDateTimeInTimeZone(
                            article.article_schedule?.publish_at,
                            ZAGREB_TIME_ZONE,
                          )}
                        </span>
                      </div>

                      {isScheduleChecked && (
                        <div className="edit-article-schedule-panel">
                          <div className="edit-article-schedule-grid">
                            <ArticleSchedulePicker
                              value={scheduleDateTime}
                              timeZone={scheduleTimezone}
                              onChange={setScheduleDateTime}
                            />

                            <label>
                              Vremenska zona
                              <select
                                value={scheduleTimezone}
                                onChange={(event) =>
                                  setScheduleTimezone(event.target.value)
                                }
                              >
                                {getArticleScheduleTimeZoneOptions(
                                  scheduleTimezone,
                                ).map((timeZone) => (
                                  <option
                                    key={timeZone.value}
                                    value={timeZone.value}
                                  >
                                    {timeZone.label} ({timeZone.value})
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>

                          <div className="edit-article-schedule-newsletter">
                            <ToggleSwitch
                              name={"notify-subscribers-on-publish"}
                              description={
                                "Obavijesti pretplatnike kad članak bude objavljen"
                              }
                              value={notifySubscribersOnPublish}
                              setter={() =>
                                setNotifySubscribersOnPublish(
                                  !notifySubscribersOnPublish,
                                )
                              }
                            />
                          </div>

                          {scheduleDateTime && (
                            <div className="edit-article-schedule-preview">
                              <span>
                                Lokalno:{" "}
                                {formatDateTimeInTimeZone(
                                  zonedDateTimeLocalToUtcIso(
                                    scheduleDateTime,
                                    scheduleTimezone,
                                  ),
                                  scheduleTimezone,
                                )}
                              </span>
                              <span>
                                Zagreb:{" "}
                                {formatDateTimeInTimeZone(
                                  zonedDateTimeLocalToUtcIso(
                                    scheduleDateTime,
                                    scheduleTimezone,
                                  ),
                                  ZAGREB_TIME_ZONE,
                                )}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  <ArticleReviewPanel article={article} onSave={handleSave} />
                  {!isAdmin && !isScheduleChecked && (
                    <ToggleSwitch
                      name="notify-subscribers-after-review"
                      description="Obavijesti pretplatnike nakon odobrenja i objave članka"
                      value={notifySubscribersOnPublish}
                      setter={() =>
                        setNotifySubscribersOnPublish(
                          !notifySubscribersOnPublish,
                        )
                      }
                    />
                  )}
                  <div className="edit-article-buttons">
                    <Button type="submit" adminPrimary>
                      {!isAdmin
                        ? isScheduleChecked
                          ? "Zakaži članak i pošalji na pregled"
                          : "Pošalji na pregled"
                        : article.is_deal_draft
                          ? "spremi nacrt"
                          : "Spremi izmjene"}
                    </Button>

                    <Button type="button" white onClick={handleCancel}>
                      Odustani
                    </Button>

                    {isAdmin &&
                      getScheduleStatus(article).className === "published" && (
                        <Link
                          className="button button-fit button-admin-primary"
                          href={`/admin/clanci/newsletter/${article.id}`}
                        >
                          Pregled newslettera
                        </Link>
                      )}
                    {isAdmin &&
                      getScheduleStatus(article).className === "published" && (
                        <Button
                          type="button"
                          adminPrimary
                          onClick={resendNewsletter}
                        >
                          Ponovno pošalji newsletter pretplatnicima
                        </Button>
                      )}
                  </div>
                </Form>
              )}
            </Formik>
          ) : (
            <p>Loading...</p>
          )}
        </div>

        <Modal
          ref={dialogRef}
          toggleDialog={() => toggleDialog(dialogRef)}
          onClick={handleAddImage}
          modalInputValue={modalInputValue}
          modalImageHeightValue={imageHeightValue}
          modalImageWidthValue={imageWidthValue}
          setModalInputValue={setModalInputValue}
          setImageHeightValue={setImageHeightValue}
          setImageWidthValue={setImageWidthValue}
          isAddArticle
        />

        {modalInputValue.toString()}
        {imageHeightValue.toString()}
        {imageWidthValue.toString()}
      </>
    </div>
  );
};

export default EditArticle;
