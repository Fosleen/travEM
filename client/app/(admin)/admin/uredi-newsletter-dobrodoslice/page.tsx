"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Button from "@/components/atoms/Button";
import Input from "@/components/atoms/Input";
import { notifySuccess } from "@/components/atoms/Toast/Toast";
import { newsletterApi } from "@/utils/newsletters";
import "./EditWelcomeNewsletter.scss";

export default function EditWelcomeNewsletter() {
  const [savedUrl, setSavedUrl] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [imageError, setImageError] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    newsletterApi
      .welcome(controller.signal)
      .then(({ imageUrl }) => {
        setSavedUrl(imageUrl);
        setUrl(imageUrl);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });
    return () => controller.abort();
  }, []);

  const save = async () => {
    setIsSaving(true);
    setError("");
    try {
      const { imageUrl } = await newsletterApi.updateWelcomeImage(url.trim());
      if (imageUrl !== savedUrl) setImageError(false);
      setSavedUrl(imageUrl);
      setUrl(imageUrl);
      notifySuccess("Fotografija je spremljena.");
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Fotografiju nije moguće spremiti.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="edit-welcome-newsletter">
      <Link href="/admin/sadrzaj">Povratak na Sadržaj</Link>
      <h2>Fotografija newslettera dobrodošlice</h2>
      <p>
        Fotografija se prikazuje ispod pozdrava u mailu koji dobivaju novi
        pretplatnici.
      </p>

      {isLoading && <p role="status">Učitavanje fotografije…</p>}
      {savedUrl !== null && (
        <>
          {savedUrl && !imageError && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={savedUrl}
              alt="Trenutna fotografija newslettera"
              onError={() => setImageError(true)}
            />
          )}
          {imageError && <p>Trenutnu fotografiju nije moguće prikazati.</p>}
          <div className="edit-welcome-newsletter-field">
            <label htmlFor="welcome-newsletter-image-url">
              HTTPS poveznica na fotografiju
            </label>
            <Input
              name="welcome-newsletter-image-url"
              type="url"
              placeholder="https://…"
              maxLength={2048}
              value={url}
              disabled={isSaving}
              onChange={(event) => setUrl(event.target.value)}
            />
          </div>
          <div>
            <Button
              adminPrimary
              disabled={isSaving || !url.trim() || url.trim() === savedUrl}
              onClick={save}
            >
              {isSaving ? "Spremanje…" : "Spremi fotografiju"}
            </Button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
