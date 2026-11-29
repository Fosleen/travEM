import * as Yup from "yup";
import { articlePollForSave, pollKey } from "./articlePoll.mjs";
import type { RefObject } from "react";
import {
  ARTICLE_TYPE_AIRPLANE_TICKET_ID,
  ARTICLE_TYPE_DESTINATION_ID,
} from "@/utils/articleTypeHelpers";
import { getArticleTypes } from "@/utils/articleTypes";
import { getVisitedCountries } from "@/utils/map";
import { getSectionIcons } from "@/utils/sectionIcons";
import { getAirportCities } from "@/utils/airportCities";
import { getPlacesByCountry } from "@/utils/places";

type ImageType = "main" | "other" | "section";

type AddArticleFormImageOptions = {
  imageType: string | null;
  modalInputValue: string;
  imageWidthValue: string;
  imageHeightValue: string;
  sectionSelected: number;
  setMainArticleImage: (value: any) => void;
  setOtherArticleImages: (value: any) => void;
  setSectionImages: (value: any) => void;
  setModalInputValue: (value: string) => void;
  setImageHeightValue: (value: string) => void;
  setImageWidthValue: (value: string) => void;
  includeOtherImageDimensions?: boolean;
  includeSectionImageId?: boolean;
  emptySectionImageDimensionValue?: null | "";
};

type DeleteArticleFormImageOptions = {
  type: ImageType;
  itemIndex?: number;
  sectionIndex?: number;
  setMainArticleImage: (value: any) => void;
  setOtherArticleImages: (value: any) => void;
  setSectionImages: (value: any) => void;
  setImageType: (value: string | null) => void;
  emptyMainImageValue?: null | "";
};

export const articleValidationSchema = Yup.object().shape({
  destination_poll: Yup.mixed().test(
    "destination-poll",
    "Anketa treba pitanje do 120 znakova i 2 do 10 različitih destinacija, svaka od 2 do 60 znakova.",
    function (value) {
      if (!value || Number(this.parent.article_type) !== 2) return true;
      const poll = articlePollForSave(this.parent);
      return Boolean(
        poll &&
        typeof poll.enabled === "boolean" &&
        poll.question?.trim() &&
        poll.question.length <= 120 &&
        poll.options.length >= 2 &&
        poll.options.length <= 10 &&
        poll.options.every(
          (option: { label: string }) =>
            typeof option.label === "string" &&
            option.label.trim().length >= 2 &&
            option.label.length <= 60,
        ) &&
        new Set(
          poll.options.map((option: { label: string }) =>
            pollKey(option.label),
          ),
        ).size === poll.options.length,
      );
    },
  ),
  article_title: Yup.string()
    .required("Obavezno polje!")
    .max(100, "Naslov smije imati max 100 znakova!"),
  article_subtitle: Yup.string()
    .required("Obavezno polje!")
    .max(100, "Podnaslov smije imati max 100 znakova!"),
  article_description: Yup.string()
    .required("Obavezno polje!")
    .max(100, "Opis smije imati max 100 znakova!"),
  article_type: Yup.number().required("Obavezno polje!").integer(),
  article_airport_city_id: Yup.number().when("article_type", {
    is: (value: string | number) =>
      Number(value) === Number(ARTICLE_TYPE_AIRPLANE_TICKET_ID),
    then: () => Yup.number().required("Obavezno polje!").integer(),
    otherwise: () => Yup.number().notRequired(),
  }),
  article_country: Yup.number().when("article_type", {
    is: (value: string | number) =>
      Number(value) === Number(ARTICLE_TYPE_DESTINATION_ID),
    then: () => Yup.number().required("Obavezno polje!").integer(),
    otherwise: () => Yup.number().notRequired(),
  }),
  metatags: Yup.array().of(
    Yup.object().shape({
      metatag_text: Yup.string().required("Obavezno polje!"),
    }),
  ),
  sections: Yup.array().of(
    Yup.object().shape({
      section_subtitle: Yup.string().max(
        100,
        "Podnaslov smije imati max 100 znakova!",
      ),
      section_url_title: Yup.string()
        .when("read_more_only", {
          is: true,
          then: (schema) => schema.required("Unesi tekst poveznice."),
        })
        .max(100, "Naslov linka smije imati max 100 znakova!"),
      section_url_link: Yup.string()
        .when("read_more_only", {
          is: true,
          then: (schema) =>
            schema
              .required("Unesi poveznicu.")
              .url("Unesi valjanu poveznicu.")
              .matches(
                /^https?:\/\//i,
                "Poveznica mora počinjati s https:// ili http://.",
              ),
        })
        .max(512, "Poveznica smije imati najviše 512 znaka."),
    }),
  ),
});

export const hasMainArticleImage = (mainArticleImage: string | null) => {
  return mainArticleImage != "" && mainArticleImage;
};

export const navigateToArticles = (router: any) => {
  router.push("/admin/clanci");
};

export const addMetatag = (arrayHelpers: any) => {
  arrayHelpers.push({
    metatag_text: "",
  });
};

export const deleteMetatag = (arrayHelpers: any, tagIndex: number) => {
  arrayHelpers.remove(tagIndex);
};

export const toggleDialog = (dialogRef: RefObject<HTMLDialogElement>) => {
  if (dialogRef && dialogRef.current) {
    if (dialogRef.current.hasAttribute("open")) {
      dialogRef.current.close();
    } else {
      dialogRef.current.showModal();
    }
  }
};

export const deleteArticleFormImage = ({
  type,
  itemIndex,
  sectionIndex,
  setMainArticleImage,
  setOtherArticleImages,
  setSectionImages,
  setImageType,
  emptyMainImageValue = "",
}: DeleteArticleFormImageOptions) => {
  if (type == "main") {
    setMainArticleImage(emptyMainImageValue);
  } else if (type == "other") {
    setOtherArticleImages((prev: any[]) =>
      prev.filter((_image, index) => index !== itemIndex),
    );
  } else if (type == "section" && sectionIndex !== undefined) {
    setSectionImages((prevSectionImages: any[][]) => [
      ...prevSectionImages.slice(0, sectionIndex),
      (prevSectionImages[sectionIndex] || []).filter(
        (_image, index) => index !== itemIndex,
      ),
      ...prevSectionImages.slice(sectionIndex + 1),
    ]);
  }

  setImageType(null);
};

export const addArticleFormImage = ({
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
  includeOtherImageDimensions = false,
  includeSectionImageId = false,
  emptySectionImageDimensionValue = "",
}: AddArticleFormImageOptions) => {
  if (imageType == "main") {
    setMainArticleImage(modalInputValue);
  } else if (imageType == "other") {
    setOtherArticleImages((prev: any[]) => [
      ...prev,
      {
        url: modalInputValue,
        ...(includeOtherImageDimensions
          ? { width: imageWidthValue, height: imageHeightValue }
          : {}),
      },
    ]);
  } else if (imageType == "section") {
    setSectionImages((prevSectionImages: any[][]) => [
      ...prevSectionImages.slice(0, sectionSelected),
      [
        ...(prevSectionImages[sectionSelected] || []),
        {
          ...(includeSectionImageId ? { id: null } : {}),
          url: modalInputValue,
          width: imageWidthValue || emptySectionImageDimensionValue,
          height: imageHeightValue || emptySectionImageDimensionValue,
        },
      ],
      ...prevSectionImages.slice(sectionSelected + 1),
    ]);

    // A section image is useful in the article gallery as well. Keep it there
    // independently so removing it from a section does not remove it from the
    // gallery, and avoid adding the same URL more than once.
    setOtherArticleImages((prev: any[]) => {
      const normalizedUrl = modalInputValue.trim();
      const alreadyInGallery = prev.some(
        (image) => String(image?.url || "").trim() === normalizedUrl,
      );

      if (!normalizedUrl || alreadyInGallery) return prev;

      return [
        ...prev,
        {
          url: normalizedUrl,
          ...(includeOtherImageDimensions
            ? { width: imageWidthValue, height: imageHeightValue }
            : {}),
        },
      ];
    });
  }

  setModalInputValue("");
  setImageHeightValue("");
  setImageWidthValue("");
};

export const fetchArticleFormOptions = async () => {
  const [articleTypesData, countriesData, sectionIconsData, airportsData] =
    await Promise.all([
      getArticleTypes(),
      getVisitedCountries(),
      getSectionIcons(),
      getAirportCities(true),
    ]);

  return {
    articleTypesData,
    countriesData,
    sectionIconsData,
    airportsData,
  };
};

export const fetchArticlePlaces = async (
  selectedCountryId: string | number,
) => {
  return getPlacesByCountry(Number(selectedCountryId));
};
