// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-nocheck
import { apiUrl } from "./api";
import { articleResponse } from "./articleResponse";

// Helper function to get token (only on client side)
const getToken = () => {
  if (typeof window !== "undefined") {
    return localStorage.getItem("jwt");
  }
  return null;
};

// api/article.ts

export async function getArticleById(
  id: number,
  noCache: boolean = false,
  includeScheduled: boolean = noCache,
) {
  try {
    // console.log(`Fetching article ${id} from ${apiUrl}/articles/${id}`);
    const token = getToken();
    const includeScheduledQuery = includeScheduled
      ? "&includeScheduled=true"
      : "";

    const response = await fetch(
      `${apiUrl}/articles/${includeScheduled && token ? "manage/" : ""}${id}?noCache=${noCache}${includeScheduledQuery}`,
      {
        cache: "no-store",
        headers: {
          Accept: "application/json",
          ...(includeScheduled && token
            ? { Authorization: `Bearer ${token}` }
            : {}),
        },
      },
    );

    if (!response.ok) {
      console.error(`API Error: ${response.status} ${response.statusText}`);
      const errorText = await response.text();
      console.error("Error response:", errorText);
      return { error: true, message: errorText };
    }

    const data = await articleResponse(response);
    // console.log("Article fetched successfully:", data.title);
    return data;
  } catch (error) {
    console.error("Fetch error:", error);
    return { error: true, message: error.message };
  }
}

export async function getArticlesByType(
  page = 1,
  pageSize = 8,
  article_type: number,
) {
  try {
    const response = await fetch(
      `${apiUrl}/articles?page=${page}&pageSize=${pageSize}&articleType=${article_type}`,
      {
        cache: "no-store",
      },
    );

    if (!response.ok) {
      const errorData = await response.json();
      console.log(errorData.error);
      return [];
    }

    return await response.json();
  } catch (error) {
    console.error("Error fetching articles by type:", error);
    return [];
  }
}

export async function getRecommendedArticles(id: number, type: string) {
  try {
    const response = await fetch(
      `${apiUrl}/articles/recommended/${id}?type=${type}`,
      {
        cache: "no-store",
      },
    );

    if (!response.ok) {
      const errorData = await response.json();
      console.warn(
        "Homepage articles are temporarily unavailable:",
        errorData.error,
      );
      return [];
    }

    return await response.json();
  } catch (error) {
    console.error("Error fetching recommended articles:", error);
    return { error: error.message };
  }
}

export async function getArticlesByName(
  name: string,
  page = 1,
  pageSize = 12,
  includeScheduled: boolean = false,
) {
  try {
    const token = getToken();

    const response = await fetch(
      `${apiUrl}/articles/${includeScheduled ? "manage" : `search/${encodeURIComponent(name)}`}?search=${encodeURIComponent(name)}&page=${page}&pageSize=${pageSize}${
        includeScheduled ? "&includeScheduled=true" : ""
      }`,
      {
        cache: "no-store",
        headers: includeScheduled
          ? {
              Authorization: `Bearer ${token}`,
            }
          : undefined,
      },
    );

    if (!includeScheduled && response.status === 404) {
      return { data: [], total: 0, totalPages: 0 };
    }

    if (!response.ok) {
      const errorData = await response.json();
      console.log(errorData.error);
      return { error: errorData.error };
    }

    return await response.json();
  } catch (error) {
    console.error("Error fetching articles by name:", error);
    return { error: error.message };
  }
}

export async function getArticles(
  page = 1,
  pageSize = 12,
  articleType: number | null = null,
  includeScheduled: boolean = false,
) {
  try {
    const token = getToken();

    const response = await fetch(
      `${apiUrl}/articles${includeScheduled ? "/manage" : ""}?page=${page}&pageSize=${pageSize}&articleType=${articleType}${
        includeScheduled ? "&includeScheduled=true" : ""
      }`,
      {
        cache: "no-store",
        headers:
          includeScheduled && token
            ? {
                Authorization: `Bearer ${token}`,
              }
            : undefined,
      },
    );

    if (!response.ok) {
      const errorData = await response.json();
      console.log(errorData.error);
      return { error: errorData.error };
    }

    return await response.json();
  } catch (error) {
    console.error("Error fetching articles:", error);
    return { error: error.message };
  }
}

export async function getTipsFeaturedArticle(articleTypeId: number) {
  try {
    const response = await fetch(
      `${apiUrl}/articles/tips-featured/${articleTypeId}`,
      {
        cache: "no-store",
      },
    );

    if (!response.ok) {
      const errorData = await response.json();
      console.log(errorData.error);
      return null;
    }

    return await response.json();
  } catch (error) {
    console.error("Error fetching tips featured article:", error);
    return null;
  }
}

export async function getHomepageArticles(noCache: boolean = false) {
  try {
    const token = getToken();
    const includeScheduled = noCache && Boolean(token);

    const response = await fetch(
      `${apiUrl}/articles/homepage?noCache=${noCache}${
        includeScheduled ? "&includeScheduled=true" : ""
      }`,
      {
        cache: "no-store",
        headers: includeScheduled
          ? {
              Authorization: `Bearer ${token}`,
            }
          : undefined,
      },
    );

    if (!response.ok) {
      const errorData = await response.json();
      console.log(errorData.error);
      return { error: errorData.error };
    }

    return await response.json();
  } catch (error) {
    console.warn("Homepage articles are temporarily unavailable:", error);
    return [];
  }
}

export async function getFavoriteArticleByCountry(
  id: number,
  noCache: boolean = false,
) {
  try {
    const response = await fetch(
      `${apiUrl}/articles/country/top/${id}?noCache=${noCache}`,
      {
        cache: "no-store",
      },
    );

    if (!response.ok) {
      const errorData = await response.json();
      console.log(errorData.error);
      return { error: errorData.error };
    }

    return await response.json();
  } catch (error) {
    console.error("Error fetching favorite article:", error);
    return { error: error.message };
  }
}

export async function addArticle(
  title: string,
  subtitle: string,
  description: string,
  video: string,
  metatags: string,
  article_type_id: number,
  country_id: number | null,
  place_id: number | null,
  main_image_url: string,
  user_id: number,
  date_written: Date | string,
  date_updated: Date | string | null,
  airport_city_id: number | null,
  is_far_destination: boolean = false,
  is_tips_featured: boolean = false,
  domago_partner_enabled: boolean = false,
  publish_at?: string | null,
  publish_timezone?: string,
  notify_subscribers_on_publish?: boolean,
  my_travel_map_enabled?: boolean,
) {
  const token = getToken();
  const requestBody = {
    title,
    subtitle,
    description,
    video,
    metatags,
    article_type_id,
    country_id,
    place_id,
    user_id,
    main_image_url,
    date_written,
    date_updated,
    airport_city_id,
    is_far_destination,
    is_tips_featured,
    domago_partner_enabled,
    ...(my_travel_map_enabled !== undefined ? { my_travel_map_enabled } : {}),
    ...(publish_at !== undefined ? { publish_at } : {}),
    ...(publish_timezone !== undefined ? { publish_timezone } : {}),
    ...(notify_subscribers_on_publish !== undefined
      ? { notify_subscribers_on_publish }
      : {}),
  };

  const response = await fetch(`${apiUrl}/articles`, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    method: "POST",
    body: JSON.stringify(requestBody),
  });

  const data = await articleResponse(response);

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}

export async function updateOrCreateTopHomepageArticles(
  articleIds: Array<number>,
  specialTypeId: number,
) {
  const token = getToken();

  const response = await fetch(`${apiUrl}/articles/homepage/${specialTypeId}`, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    method: "PUT",
    body: JSON.stringify({
      article_id: articleIds,
    }),
  });

  const data = await articleResponse(response);

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}

export async function updateArticle(
  id: number,
  title: string,
  subtitle: string,
  description: string,
  metatags: string,
  main_image_url: string,
  date_written: Date | string,
  date_updated: Date | string | null,
  article_type_id: number,
  country_id: number | null | string,
  place_id: number | null | string,
  airport_city_id: number | null,
  is_far_destination: boolean = false,
  is_tips_featured: boolean = false,
  domago_partner_enabled: boolean = false,
  publish_at?: string | null,
  publish_timezone?: string,
  notify_subscribers_on_publish?: boolean,
  my_travel_map_enabled?: boolean,
) {
  const requestBody = {
    title,
    subtitle,
    description,
    metatags,
    main_image_url,
    date_written,
    date_updated,
    article_type_id,
    airport_city_id,
    country_id,
    place_id,
    is_far_destination,
    is_tips_featured,
    domago_partner_enabled,
    ...(my_travel_map_enabled !== undefined ? { my_travel_map_enabled } : {}),
    ...(publish_at !== undefined ? { publish_at } : {}),
    ...(publish_timezone !== undefined ? { publish_timezone } : {}),
    ...(notify_subscribers_on_publish !== undefined
      ? { notify_subscribers_on_publish }
      : {}),
  };

  const token = getToken();

  const response = await fetch(`${apiUrl}/articles/${id}`, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    method: "PATCH",
    body: JSON.stringify(requestBody),
  });

  const data = await articleResponse(response);

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  // console.log("data", data);

  return data;
}

export async function deleteArticleById(id: number) {
  const token = getToken();

  const response = await fetch(`${apiUrl}/articles/${id}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    method: "DELETE",
  });

  const data = await articleResponse(response);

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}

export async function createTopCountryArticle(articleId: number) {
  const token = getToken();

  const response = await fetch(`${apiUrl}/articles/country/top`, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    method: "PUT",
    body: JSON.stringify({
      article_id: articleId,
    }),
  });

  const data = await articleResponse(response);

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}

export async function removeTopCountryArticle(articleId: number) {
  const token = getToken();

  const response = await fetch(`${apiUrl}/articles/country/top/${articleId}`, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    method: "DELETE",
  });

  const data = await articleResponse(response);

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}

export async function createTopPlaceArticle(articleId: number) {
  const token = getToken();
  const response = await fetch(`${apiUrl}/articles/place/top`, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    method: "PUT",
    body: JSON.stringify({ article_id: articleId }),
  });
  const data = await articleResponse(response);

  if (!response.ok)
    throw new Error(data.error || "Istaknuti članak nije spremljen.");
  return data;
}

export async function removeTopPlaceArticle(articleId: number) {
  const token = getToken();
  const response = await fetch(`${apiUrl}/articles/place/top/${articleId}`, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    method: "DELETE",
  });

  if (response.status === 404) return {};

  const data = await articleResponse(response);
  if (!response.ok)
    throw new Error(data.error || "Istaknuti članak nije uklonjen.");
  return data;
}

export async function getArticleBySlug(slug: string) {
  try {
    const response = await fetch(
      `${apiUrl}/articles/slug/${encodeURIComponent(slug)}`,
      {
        cache: "no-store",
        headers: { Accept: "application/json" },
      },
    );

    if (!response.ok) {
      return { error: true, status: response.status };
    }

    return await response.json();
  } catch (error) {
    console.error("Error fetching article by slug:", error);
    return { error: true };
  }
}
