// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
"use client";

import ArticleFragment from "@/components/user/molecules/ArticleFragment";
import ArticleHero from "@/components/user/molecules/ArticleHero";
import ArticleTableOfContents from "@/components/user/molecules/ArticleTableOfContents";
import "./Article.scss";
import ArticleReadMore from "@/components/user/atoms/ArticleReadMore";
import { isReadMoreSection } from "@/utils/articleReadMore.mjs";
import ArticleDestinationPoll from "@/components/user/molecules/ArticleDestinationPoll/ArticleDestinationPoll";
import { pollInsertIndex } from "@/utils/articlePoll.mjs";
import CountryPlaces from "@/components/user/molecules/CountryPlaces";
import React, { useMemo, useState } from "react";
import { useEffect } from "react";
import RecommendedPosts from "@/components/user/molecules/RecommendedPosts";
import { useRouter } from "next/navigation";
import Lightbox from "yet-another-react-lightbox";
import "yet-another-react-lightbox/styles.css";

import ArticleTableOfContentsDropUp from "@/components/user/molecules/ArticleTableOfContentsDropUp/ArticleTableOfContentsDropUp";
import ArticleNewsletterCallToAction from "@/components/user/molecules/ArticleNewsletterCallToAction/ArticleNewsletterCallToAction";
import ArticleSupportCallToAction from "@/components/user/molecules/ArticleSupportCallToAction/ArticleSupportCallToAction";
import { parseBooleanValue } from "@/utils/parseBooleanValue";
import { openLightbox } from "@/utils/lightbox";
import ArticleComments from "@/components/user/molecules/ArticleComments";
import { toUrlSlug } from "@/utils/url";
import DomagoPartnerBanner from "@/components/user/molecules/DomagoPartnerBanner/DomagoPartnerBanner";
import { getDomagoPartnerBanner } from "@/utils/domagoPartnerBanner";
import {
  MyTravelMapBanner,
  MyTravelMapOrder,
  useMyTravelMap,
} from "./MyTravelMap";

interface ArticleProps {
  initialArticle: any;
  initialCountryPlaces: any[];
}

const getNewsletterInsertIndex = (sectionsLength: number) => {
  if (sectionsLength <= 0) return -1;
  if (sectionsLength <= 4) return 1;
  if (sectionsLength <= 7) return 2;
  return 3;
};

const getSupportInsertIndex = (sectionsLength: number) => {
  if (sectionsLength < 15) return -1;

  return Math.floor(sectionsLength * 0.65);
};

const findDomagoInsertIndex = (
  targetIndex: number,
  sectionsLength: number,
  newsletterIndex: number,
  usedIndexes: number[] = [],
) => {
  const isSuitable = (index: number) =>
    index >= 0 &&
    index < sectionsLength &&
    Math.abs(index - newsletterIndex) > 1 &&
    usedIndexes.every((usedIndex) => Math.abs(index - usedIndex) >= 5);

  for (let offset = 0; offset < sectionsLength; offset += 1) {
    const afterTarget = targetIndex + offset;
    if (isSuitable(afterTarget)) return afterTarget;

    const beforeTarget = targetIndex - offset;
    if (offset > 0 && isSuitable(beforeTarget)) return beforeTarget;
  }

  return Math.min(Math.max(targetIndex, 0), sectionsLength - 1);
};

const getDomagoInsertIndexes = (
  sectionsLength: number,
  newsletterIndex: number,
) => {
  if (sectionsLength <= 0) return [];
  if (sectionsLength <= 6) return [sectionsLength - 1];

  if (sectionsLength <= 13) {
    return [
      findDomagoInsertIndex(
        Math.floor(sectionsLength * 0.3),
        sectionsLength,
        newsletterIndex,
      ),
    ];
  }

  const firstIndex = findDomagoInsertIndex(
    Math.floor(sectionsLength * 0.35),
    sectionsLength,
    newsletterIndex,
  );
  const secondIndex = findDomagoInsertIndex(
    Math.floor(sectionsLength * 0.75),
    sectionsLength,
    newsletterIndex,
    [firstIndex],
  );

  return [firstIndex, secondIndex];
};

const Article = ({ initialArticle, initialCountryPlaces }: ArticleProps) => {
  const router = useRouter();
  const articleContent = initialArticle;
  const destinationPollIndex = useMemo(
    () => pollInsertIndex(articleContent.sections || []),
    [articleContent.sections],
  );
  const countryPlaces = initialCountryPlaces;
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [domagoConfig, setDomagoConfig] = useState(null);
  const usesDomagoPartner = parseBooleanValue(
    articleContent?.domagoPartnerEnabled,
  );
  const travelMap = useMyTravelMap(
    articleContent.id,
    parseBooleanValue(articleContent.myTravelMapEnabled),
  );
  const travelMapOrder = travelMap.offer && (
    <MyTravelMapOrder
      key={articleContent.id}
      articleId={articleContent.id}
      offer={travelMap.offer}
      updateOffer={travelMap.updateOffer}
    />
  );
  const lastBodySection = (articleContent.sections || []).reduce(
    (last, section, index) =>
      isReadMoreSection(section, section.section_images || []) ? last : index,
    -1,
  );

  useEffect(() => {
    if (usesDomagoPartner)
      getDomagoPartnerBanner().then(setDomagoConfig).catch(console.error);
  }, [usesDomagoPartner]);

  const renderSupportBanner = () =>
    usesDomagoPartner ? (
      domagoConfig && <DomagoPartnerBanner config={domagoConfig} />
    ) : (
      <ArticleSupportCallToAction />
    );

  const sectionsLength = articleContent?.sections?.length || 0;

  const handleCountryClick = () => {
    router.push(`/destinacija/${toUrlSlug(articleContent.country.name)}`);
  };

  const handlePlaceClick = () => {
    router.push(
      `/destinacija/${toUrlSlug(articleContent.country.name)}/${toUrlSlug(
        articleContent.place.name,
      )}`,
    );
  };

  const galleryImages = articleContent?.gallery_images?.filter(
    (image) => image.url,
  );

  const newsletterInsertIndex = useMemo(() => {
    return getNewsletterInsertIndex(sectionsLength);
  }, [sectionsLength]);

  const supportInsertIndex = useMemo(() => {
    return getSupportInsertIndex(sectionsLength);
  }, [sectionsLength]);

  const domagoInsertIndexes = useMemo(
    () => getDomagoInsertIndexes(sectionsLength, newsletterInsertIndex),
    [sectionsLength, newsletterInsertIndex],
  );

  const shouldShowBottomNewsletter = sectionsLength >= 10;
  const shouldShowInlineSupport = usesDomagoPartner
    ? domagoInsertIndexes.length > 0
    : supportInsertIndex !== -1;
  const shouldShowBottomSupport = usesDomagoPartner
    ? sectionsLength === 0
    : sectionsLength >= 3;

  const shouldShowSectionVisaInfo = (section: any) => {
    const hasEnabledVisaInfo =
      parseBooleanValue(section?.show_visa_info) ||
      parseBooleanValue(section?.showVisaInfo);

    return (
      hasEnabledVisaInfo &&
      articleContent?.country?.id &&
      articleContent?.country?.name
    );
  };

  const shouldShowSectionBestTimeToVisit = (section: any) => {
    const hasEnabledBestTime =
      parseBooleanValue(section?.show_best_time_to_visit) ||
      parseBooleanValue(section?.showBestTimeToVisit);

    return (
      hasEnabledBestTime &&
      articleContent?.country?.id &&
      articleContent?.country?.name
    );
  };

  const shouldShowSectionCountryLanguage = (section: any) => {
    const hasEnabledCountryLanguage =
      parseBooleanValue(section?.show_country_language) ||
      parseBooleanValue(section?.showCountryLanguage);

    return hasEnabledCountryLanguage && articleContent?.country?.id;
  };

  const getArticlePlaceId = () => {
    return articleContent?.place?.id || articleContent?.placeId || null;
  };

  const getArticlePlaceNameDative = () => {
    return (
      articleContent?.place?.name_dative ||
      articleContent?.place?.nameDative ||
      articleContent?.place?.name ||
      ""
    );
  };

  return (
    <div>
      <div className="article-container">
        <ArticleHero article={articleContent} />
      </div>

      <div className="article-location-parent">
        <div className="article-location-container">
          {articleContent.articleTypeId === 1 && (
            <div className="article-location">
              <img
                src="/images/location.png"
                alt="location"
                width={20}
                height={24}
              />
              <h4 onClick={handlePlaceClick} className="article-location-text">
                {articleContent.place && `${articleContent.place.name}, `}
              </h4>
              <h4
                onClick={handleCountryClick}
                className="article-location-text"
              >
                {articleContent.country.name}
              </h4>
            </div>
          )}
        </div>
      </div>

      <ArticleTableOfContents
        article={articleContent}
        key={articleContent.id}
      />

      <div className="toc-dropup-sentinel" />

      <ArticleTableOfContentsDropUp article={articleContent} />

      <div className="article-content">
        {travelMap.offer && <MyTravelMapBanner offer={travelMap.offer} />}
        {Number(articleContent.articleTypeId) === 2 &&
          !(articleContent.sections || []).length && (
            <ArticleDestinationPoll
              key={articleContent.id}
              articleId={articleContent.id}
            />
          )}
        {lastBodySection === -1 && travelMapOrder}
        {articleContent?.sections?.map((section, index) => (
          <React.Fragment key={index}>
            <ArticleFragment
              section={section}
              index={index}
              showVisaInfo={shouldShowSectionVisaInfo(section)}
              visaInfoCountryId={articleContent?.country?.id}
              visaInfoCountryName={articleContent?.country?.name}
              showBestTimeToVisit={shouldShowSectionBestTimeToVisit(section)}
              bestTimeCountryId={articleContent?.country?.id}
              bestTimeCountrySlug={articleContent?.country?.name || ""}
              bestTimePlaceId={getArticlePlaceId()}
              bestTimePlaceNameDative={getArticlePlaceNameDative()}
              showCountryLanguage={shouldShowSectionCountryLanguage(section)}
              countryLanguageCountryId={articleContent?.country?.id}
            />
            {index === lastBodySection && travelMapOrder}

            {section.link_title !== "" && (
              <ArticleReadMore
                section={section}
                featured={
                  Number(articleContent.articleTypeId) === 2 &&
                  isReadMoreSection(section, section.section_images || [])
                }
              />
            )}
            {Number(articleContent.articleTypeId) === 2 &&
              index === destinationPollIndex && (
                <ArticleDestinationPoll
                  key={articleContent.id}
                  articleId={articleContent.id}
                />
              )}

            {index === newsletterInsertIndex && (
              <ArticleNewsletterCallToAction />
            )}

            {shouldShowInlineSupport &&
              (usesDomagoPartner
                ? domagoInsertIndexes.includes(index)
                : index === supportInsertIndex) &&
              renderSupportBanner()}
          </React.Fragment>
        ))}

        {shouldShowBottomNewsletter && <ArticleNewsletterCallToAction />}

        {shouldShowBottomSupport && renderSupportBanner()}

        <ArticleFragment article={articleContent} />
      </div>

      <ArticleComments articleId={articleContent.id} />

      <div className="article-gallery-text-wrapper">
        {galleryImages?.length > 0 && <h3>Slika govori 1000 riječi</h3>}

        {articleContent.articleTypeId === 1 && (
          <div className="article-location-container">
            <div className="article-location">
              <img
                src="/images/location.png"
                alt="location"
                width={20}
                height={24}
              />
              <h4 onClick={handlePlaceClick} className="article-location-text">
                {articleContent.place && `${articleContent.place.name}, `}
              </h4>
              <h4
                onClick={handleCountryClick}
                className="article-location-text"
              >
                {articleContent.country.name}
              </h4>
            </div>
          </div>
        )}
      </div>

      <div className="article-gallery-wrapper">
        {galleryImages?.length > 0 && (
          <div className="gallery-grid">
            {galleryImages.map((image, index) => (
              <div
                key={image.id || index}
                className="gallery-item"
                onClick={() =>
                  openLightbox({
                    index,
                    setLightboxIndex,
                    setLightboxOpen,
                  })
                }
              >
                <img
                  src={image.url.trim()}
                  alt={image.alt || "Gallery image"}
                  width={image.width || 600}
                  height={image.height || 400}
                  sizes="(max-width: 768px) 50vw, 33vw"
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    cursor: "pointer",
                  }}
                />
              </div>
            ))}
          </div>
        )}

        <Lightbox
          open={lightboxOpen}
          close={() => setLightboxOpen(false)}
          index={lightboxIndex}
          slides={galleryImages?.map((image) => ({
            src: image.url.trim(),
            alt: image.alt || "Gallery image",
          }))}
        />
      </div>

      {countryPlaces.length !== 0 && (
        <CountryPlaces hasPadding={false} places={countryPlaces} />
      )}

      <div className="article-connected-articles-wrapper">
        <RecommendedPosts
          id={articleContent.id}
          type={articleContent.articleTypeId}
        />
      </div>
    </div>
  );
};

export default Article;
