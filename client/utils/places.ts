import { PlacesData } from "../common/types";
import { apiUrl } from "./api";

// Helper to get auth token (only works client-side)
const getAuthToken = () => {
  if (typeof window !== "undefined") {
    return localStorage.getItem("jwt");
  }

  return null;
};

export async function getPlaces(page = 1, pageSize = 12) {
  const response = await fetch(
    `${apiUrl}/places?page=${page}&pageSize=${pageSize}`,
    {
      cache: "no-store",
    }
  );

  const data = await response.json();

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}

export async function getPlacesWithImage() {
  const response = await fetch(`${apiUrl}/places/with-image`, {
    cache: "no-store",
  });

  const data = await response.json();

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}

export async function getPlacesByCountry(id: number) {
  const response = await fetch(`${apiUrl}/countries/places/${id}`, {
    cache: "no-store",
  });

  const data = await response.json();

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}

export async function getPlaceById(id: number): Promise<PlacesData | null> {
  const response = await fetch(`${apiUrl}/places/id/${id}`, {
    cache: "no-store",
  });

  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Error fetching place");

  return response.json();
}

export async function getPlacesByName(
  name: string,
  page = 1,
  pageSize = 12,
  noCache: boolean = false
) {
  const encodedName = encodeURIComponent(name);
  const response = await fetch(
    `${apiUrl}/places/search/${encodedName}?page=${page}&pageSize=${pageSize}&noCache=${noCache}`,
    {
      cache: "no-store",
    }
  );

  const data = await response.json();

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}

export async function addPlace(
  name: string,
  description: string,
  map_icon: string,
  is_on_homepage_map: boolean,
  is_above_homepage_map: boolean,
  latitude: number,
  longitude: number,
  main_image_url: string,
  country_id: number,
  videos: Array<string>,
  name_genitive: string,
  name_dative: string,
  name_accusative: string,
  name_locative: string,
  best_time_to_visit: any
) {
  const token = getAuthToken();

  const response = await fetch(`${apiUrl}/places`, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    method: "POST",
    body: JSON.stringify({
      name,
      name_genitive,
      name_dative,
      name_accusative,
      name_locative,
      description,
      map_icon,
      is_on_homepage_map,
      is_above_homepage_map,
      latitude,
      longitude,
      main_image_url,
      country_id,
      videos,
      best_time_to_visit,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}

export async function addPlaceOnMap(id: number) {
  const token = getAuthToken();

  const response = await fetch(`${apiUrl}/places/${id}`, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    method: "PATCH",
    body: JSON.stringify({
      is_on_homepage_map: 1,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}

export async function removePlaceOnMap(id: number) {
  const token = getAuthToken();

  const response = await fetch(`${apiUrl}/places/${id}`, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    method: "PATCH",
    body: JSON.stringify({
      is_on_homepage_map: 0,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}

export async function addPlaceAboveMap(id: number) {
  const token = getAuthToken();

  const response = await fetch(`${apiUrl}/places/${id}`, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    method: "PATCH",
    body: JSON.stringify({
      is_above_homepage_map: 1,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}

export async function removePlaceAboveMap(id: number) {
  const token = getAuthToken();

  const response = await fetch(`${apiUrl}/places/${id}`, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    method: "PATCH",
    body: JSON.stringify({
      is_above_homepage_map: 0,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}

export async function deletePlaceById(id: number) {
  const token = getAuthToken();

  const response = await fetch(`${apiUrl}/places/${id}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    method: "DELETE",
  });

  const data = await response.json();

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}

export async function updatePlace(place: PlacesData & { best_time_to_visit?: any }) {
  const token = getAuthToken();

  const response = await fetch(`${apiUrl}/places/${place.id}`, {
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    method: "PATCH",
    body: JSON.stringify({
      description: place.description,
      name: place.name,
      name_genitive: place.name_genitive,
      name_dative: place.name_dative,
      name_accusative: place.name_accusative,
      name_locative: place.name_locative,
      main_image_url: place.main_image_url,
      map_icon: place.map_icon,
      is_on_homepage_map: place.is_on_homepage_map,
      is_above_homepage_map: place.is_above_homepage_map,
      latitude: place.latitude,
      longitude: place.longitude,
      country_id: place.country_id,
      featured_article_id: place.featured_article_id ?? null,
      best_time_to_visit: place.best_time_to_visit,
    }),
  });

  const data = await response.json();

  if (!response.ok) {
    console.log(data.error);
    return data.error;
  }

  return data;
}
