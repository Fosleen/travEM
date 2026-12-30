import service from "../services/placeService.js";
import videoService from "../services/videoService.js";

class PlacesController {
  async getFavoritePlaces(req, res) {
    const response = await service.getFavoritePlaces();

    if (response == undefined) {
      res.status(404).json({ error: "No favorite places found" });
    } else {
      res.status(200).json(response);
    }
  }

  async getFeaturedPlaces(req, res) {
    const response = await service.getFeaturedPlaces();

    if (response == undefined) {
      res.status(404).json({ error: "No featured places found" });
    } else {
      res.status(200).json(response);
    }
  }

  async getPlaces(req, res) {
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 12;

    const response = await service.getPlaces(page, pageSize);

    if (response.data.length === 0) {
      res.status(404).json({ error: "No places found" });
    } else {
      res.status(200).json(response);
    }
  }

  async getPlacesWithImage(req, res) {
    const response = await service.getPlacesWithImage();

    if (response == undefined) {
      res.status(404).json({ error: "No places with image found" });
    } else {
      res.status(200).json(response);
    }
  }

  async getPlaceById(req, res) {
    const { id } = req.params;
    const response = await service.getPlaceById(id);

    if (!response) {
      res.status(404).json({ error: `No place found by id ${id}` });
    } else if (typeof response === "string") {
      res.status(500).json({ error: response });
    } else {
      res.status(200).json(response);
    }
  }

  async getPlaceByName(req, res) {
    const { name } = req.params;
    const page = parseInt(req.query.page) || 1;
    const pageSize = parseInt(req.query.pageSize) || 200;

    const response = await service.getPlaceByName(name, page, pageSize);

    if (!response || response.length == 0) {
      res.status(404).json({ error: `No place found by name ${name}` });
    } else {
      res.status(200).json(response);
    }
  }

  async addPlace(req, res) {
    const response = await service.addPlace(
      req.body.name,
      req.body.name_genitive,
      req.body.name_dative,
      req.body.name_accusative,
      req.body.name_locative,
      req.body.description,
      req.body.main_image_url,
      req.body.map_icon,
      req.body.is_on_homepage_map,
      req.body.is_above_homepage_map,
      req.body.latitude,
      req.body.longitude,
      req.body.country_id,
      req.body.best_time_to_visit
    );

    if (!response) {
      res.status(500).json({ error: "Error inserting place" });
      return;
    }

    if (response.error) {
      res.status(400).json({ error: response.error });
      return;
    }

    let response2;

    if (req.body.videos) {
      const videos = req.body.videos;

      await Promise.all(
        videos.map(
          async (el) =>
            await videoService.addVideo(
              el.video_url,
              null,
              response.toJSON().id,
              null
            )
        )
      );

      response2 = videos;
    } else {
      response2 = null;
    }

    if (response === undefined || response2 === undefined) {
      res.status(500).json({ error: "Error inserting place" });
    } else {
      res.status(200).json(response);
    }
  }

  async patchPlace(req, res) {
    const { id } = req.params;

    const response = await service.patchPlace(
      id,
      req.body.name,
      req.body.name_genitive,
      req.body.name_dative,
      req.body.name_accusative,
      req.body.name_locative,
      req.body.description,
      req.body.main_image_url,
      req.body.map_icon,
      req.body.is_on_homepage_map,
      req.body.is_above_homepage_map,
      req.body.latitude,
      req.body.longitude,
      req.body.country_id,
      req.body.featured_article_id,
      req.body.best_time_to_visit
    );

    if (!response) {
      res.status(500).json({ error: `Error updating place ${id}` });
    } else if (response.error) {
      res.status(400).json({ error: response.error });
    } else {
      res.status(200).json(response);
    }
  }

  async deletePlaceAndArticles(req, res) {
    const { id } = req.params;
    const response = await service.deletePlaceAndArticles(id);

    if (response) {
      res.status(200).json({});
    } else {
      res
        .status(500)
        .json({ error: `Error while deleting place with id ${id}` });
    }
  }
}

export default new PlacesController();
