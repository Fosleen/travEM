import { apiUrl } from "./api";

const getToken = () => {
  if (typeof window !== "undefined") {
    return localStorage.getItem("jwt");
  }
  return null;
};

export async function getSubscribers(
  page = 1,
  pageSize = 12,
  noCache: boolean = false,
  search = "",
) {
  try {
    const token = getToken();
    const query = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
      noCache: String(noCache),
    });

    if (search.trim()) {
      query.set("search", search.trim());
    }

    const response = await fetch(`${apiUrl}/subscribers?${query.toString()}`, {
      headers: {
        Accept: "application/json",
        Authorization: token ? `Bearer ${token}` : "",
      },
    });

    if (!response.ok) {
      const data = await response.json();
      console.log(data.error);
      return { error: data.error };
    }

    return await response.json();
  } catch (error: any) {
    console.error("Error fetching subscribers:", error);
    return { error: error.message };
  }
}

export async function getSubscribersStats() {
  try {
    const token = getToken();
    const response = await fetch(
      `${apiUrl}/subscribers/new-subscribers-previous-period`,
      {
        headers: {
          Accept: "application/json",
          Authorization: token ? `Bearer ${token}` : "",
        },
      },
    );

    if (!response.ok) {
      const data = await response.json();
      console.log(data.error);
      return { error: data.error };
    }

    return await response.json();
  } catch (error: any) {
    console.error("Error fetching subscriber stats:", error);
    return { error: error.message };
  }
}

export async function getSubscribersWithoutPagination() {
  try {
    const token = getToken();
    const response = await fetch(`${apiUrl}/subscribers/no-pagination`, {
      headers: {
        Accept: "application/json",
        Authorization: token ? `Bearer ${token}` : "",
      },
    });

    if (!response.ok) {
      const data = await response.json();
      console.log(data.error);
      return { error: data.error };
    }

    return await response.json();
  } catch (error: any) {
    console.error("Error fetching subscribers:", error);
    return { error: error.message };
  }
}

const pendingNewsletterKeys = new Map<string, string>();

export async function sendNewsletterToSubscribers(
  subscribers: Array<any>,
  article: any,
) {
  try {
    const token = getToken();
    const articleKey = String(article.id || article.article_id);
    const requestKey =
      pendingNewsletterKeys.get(articleKey) || crypto.randomUUID();
    pendingNewsletterKeys.set(articleKey, requestKey);
    const response = await fetch(`${apiUrl}/subscribers/send-newsletter`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: token ? `Bearer ${token}` : "",
      },
      body: JSON.stringify({
        subscribers,
        article,
        newsletter_request_key: requestKey,
      }),
    });

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.error || "Failed to send newsletter");
    }

    const data = await response.json();
    pendingNewsletterKeys.delete(articleKey);
    return data;
  } catch (error) {
    console.error("Error starting newsletter:", error);
    throw error;
  }
}

export type NewsletterSignupSource =
  "footer" | "popup" | "article_banner" | "flight_page";

export async function addSubscriber(
  email: string,
  source?: NewsletterSignupSource,
) {
  try {
    const response = await fetch(`${apiUrl}/subscribers`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ email, source }),
    });

    if (!response.ok) {
      const data = await response.json();
      console.log(data.error);
      throw new Error(data.error);
    }

    return await response.json();
  } catch (error) {
    console.error("Error adding subscriber:", error);
    throw error;
  }
}

export async function deleteSubscriber(id: number) {
  try {
    const token = getToken();
    const response = await fetch(`${apiUrl}/subscribers/${id}`, {
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      method: "DELETE",
    });

    if (!response.ok) {
      const data = await response.json();
      console.log(data.error);
      return { error: data.error };
    }

    return await response.json();
  } catch (error: any) {
    console.error("Error deleting subscriber:", error);
    return { error: error.message };
  }
}

export async function unsubscribeUser(token: string) {
  try {
    const response = await fetch(
      `${apiUrl}/subscribers/unsubscribe?userToken=${encodeURIComponent(
        token,
      )}`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      },
    );

    if (!response.ok) {
      const data = await response.json();
      console.error(data.error);
      throw new Error(data.error || "Failed to unsubscribe");
    }

    return await response.json();
  } catch (error) {
    console.error("Error unsubscribing user:", error);
    throw error;
  }
}
