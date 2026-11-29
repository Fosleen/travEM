import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";
import { apiUrl } from "@/utils/api";
import {
  ArrowDown,
  CaretLeft,
  CaretRight,
  Minus,
  Plus,
  Truck,
} from "@phosphor-icons/react";
import "./MyTravelMap.scss";

type Product = {
  id: number;
  name: string;
  description: string | null;
  priceCents: number;
  imageUrl: string | null;
  imageUrls?: string[];
  revision: string;
};

type Offer = {
  formToken: string;
  revision: string;
  partnerName: string;
  sellerName: string;
  contactEmail: string;
  shippingCents: number;
  freeShippingQuantity: number | null;
  carrier: string;
  paymentMethod: string;
  shippingCountry: string;
  termsUrl: string;
  privacyUrl: string;
  bannerText: string;
  ctaText: string;
  bannerImage: string | null;
  products: Product[];
};

const endpoint = (id: number) => `${apiUrl}/my-travel-map/${id}`;
const formatter = new Intl.NumberFormat("hr-HR", {
  style: "currency",
  currency: "EUR",
});
const money = (cents: number) => formatter.format(cents / 100);
const sectionId = "my-travel-map-order";

export function useMyTravelMap(id: number, enabled: boolean) {
  const [loaded, setLoaded] = useState<{ id: number; offer: Offer } | null>(
    null,
  );
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    fetch(endpoint(id), { cache: "no-store", signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((offer: Offer | null) => {
        if (!controller.signal.aborted) setLoaded(offer ? { id, offer } : null);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoaded(null);
      });
    return () => controller.abort();
  }, [id, enabled]);

  return {
    offer: enabled && loaded?.id === id ? loaded.offer : null,
    updateOffer: (offer: Offer) => setLoaded({ id, offer }),
  };
}

export function MyTravelMapBanner({ offer }: { offer: Offer }) {
  const lowest = offer.products.reduce(
    (price, product) => Math.min(price, product.priceCents),
    Infinity,
  );
  const image =
    offer.bannerImage ||
    offer.products.find((product) => product.imageUrl)?.imageUrl;
  const goToOrder = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
      return;
    const target = document.getElementById(sectionId);
    if (!target) return;
    event.preventDefault();
    target.focus({ preventScroll: true });
    target.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  };
  return (
    <aside
      className="my-travel-map my-travel-map__banner"
      aria-label={offer.partnerName}
    >
      {image && (
        <img
          className="my-travel-map__banner-image"
          src={image}
          alt=""
          referrerPolicy="no-referrer"
        />
      )}
      <div className="my-travel-map__banner-content">
        <span className="my-travel-map__partner">{offer.partnerName}</span>
        <h2>Scratch It! Karte na grebanje</h2>
        <p>{offer.bannerText}</p>
        <div className="my-travel-map__banner-meta">
          <strong>Od {money(lowest)}</strong>
          {(offer.shippingCents === 0 || offer.freeShippingQuantity) && (
            <span>
              <Truck size={19} aria-hidden />
              {offer.shippingCents === 0
                ? "Besplatna dostava"
                : `Besplatna dostava od ${offer.freeShippingQuantity} kom.`}
            </span>
          )}
        </div>
        <a
          className="my-travel-map__action"
          href={`#${sectionId}`}
          onClick={goToOrder}
        >
          {offer.ctaText === "Pogledaj karte" ? "Naruči karte" : offer.ctaText}{" "}
          <ArrowDown size={18} weight="bold" aria-hidden />
        </a>
      </div>
    </aside>
  );
}

function ProductGallery({ product }: { product: Product }) {
  const images = product.imageUrls?.length
    ? product.imageUrls
    : product.imageUrl
      ? [product.imageUrl]
      : [];
  const [slide, setSlide] = useState(0);
  const start = useRef(0);
  if (!images.length) return null;
  const index = Math.min(slide, images.length - 1);
  const move = (step: number) =>
    setSlide((index + step + images.length) % images.length);
  return (
    <div
      className="my-travel-map__gallery"
      role="group"
      aria-label={`Fotografije za ${product.name}`}
      onTouchStart={(event) => {
        start.current = event.changedTouches[0].clientX;
      }}
      onTouchEnd={(event) => {
        const distance = event.changedTouches[0].clientX - start.current;
        if (images.length > 1 && Math.abs(distance) > 35)
          move(distance > 0 ? -1 : 1);
      }}
    >
      <div
        className="my-travel-map__slides"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {images.map((image, position) => (
          <img
            key={image}
            src={image}
            alt={`${product.name}, fotografija ${position + 1}`}
            aria-hidden={position !== index}
            loading="lazy"
            draggable={false}
            referrerPolicy="no-referrer"
          />
        ))}
      </div>
      {images.length > 1 && (
        <>
          <button
            type="button"
            className="my-travel-map__previous"
            aria-label={`Prethodna fotografija za ${product.name}`}
            onClick={() => move(-1)}
          >
            <CaretLeft weight="bold" aria-hidden />
          </button>
          <button
            type="button"
            className="my-travel-map__next"
            aria-label={`Sljedeća fotografija za ${product.name}`}
            onClick={() => move(1)}
          >
            <CaretRight weight="bold" aria-hidden />
          </button>
          <span className="my-travel-map__photo-count" aria-live="polite">
            {index + 1} / {images.length}
          </span>
        </>
      )}
    </div>
  );
}

const customerFields = [
  {
    name: "name",
    label: "Ime i prezime",
    autocomplete: "name",
    maxLength: 120,
  },
  {
    name: "street",
    label: "Ulica i kućni broj",
    autocomplete: "street-address",
    maxLength: 150,
  },
  {
    name: "postalCode",
    label: "Poštanski broj",
    autocomplete: "postal-code",
    maxLength: 5,
    inputMode: "numeric",
    pattern: "[0-9]{5}",
  },
  {
    name: "city",
    label: "Grad",
    autocomplete: "address-level2",
    maxLength: 100,
  },
  {
    name: "phone",
    label: "Kontakt telefon",
    autocomplete: "tel",
    maxLength: 35,
    type: "tel",
  },
  {
    name: "email",
    label: "E-mail adresa",
    autocomplete: "email",
    maxLength: 254,
    type: "email",
  },
] as const;

export function MyTravelMapOrder({
  articleId,
  offer,
  updateOffer,
}: {
  articleId: number;
  offer: Offer;
  updateOffer: (offer: Offer) => void;
}) {
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [invalid, setInvalid] = useState<Record<string, string>>({});
  const [unavailable, setUnavailable] = useState(false);
  const [receipt, setReceipt] = useState<{
    orderId: string;
    simulated: boolean;
  } | null>(null);
  const confirmation = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const target = confirmation.current;
    if (!receipt || !target) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
      block: "start",
    });
  }, [receipt]);
  const submitting = useRef(false);
  const id = useRef("");
  const selected = offer.products.filter(
    (product) => quantities[product.id] > 0,
  );
  const count = selected.reduce(
    (sum, product) => sum + quantities[product.id],
    0,
  );
  const subtotal = selected.reduce(
    (sum, product) => sum + product.priceCents * quantities[product.id],
    0,
  );
  const remaining = offer.freeShippingQuantity
    ? Math.max(0, offer.freeShippingQuantity - count)
    : null;
  const shipping = count && remaining !== 0 ? offer.shippingCents : 0;
  const quantityFor = (id: number) => quantities[id] || 0;
  const setQuantity = (id: number, value: number) =>
    setQuantities((current) => ({ ...current, [id]: value }));
  const fieldError = (input: HTMLInputElement) => {
    if (input.name === "consent")
      return input.checked
        ? ""
        : "Potvrdite da ste upoznati s uvjetima i privatnošću.";
    if (!input.value.trim()) return "Ovo je polje obavezno.";
    if (input.name === "phone") {
      const phone = input.value.trim();
      const digits = phone.replace(/\D/g, "").length;
      if (!/^\+?[\d ()./-]+$/.test(phone) || digits < 6 || digits > 15)
        return "Unesite ispravan kontakt telefon.";
    }
    if (input.validity.valid) return "";
    if (input.name === "postalCode")
      return "Unesite poštanski broj od pet znamenki.";
    return input.name === "email"
      ? "Unesite ispravnu e-mail adresu."
      : "Provjerite unesenu vrijednost.";
  };
  const correctField = (input: HTMLInputElement) => {
    const { name } = input;
    if (invalid[name])
      setInvalid((current) => ({ ...current, [name]: fieldError(input) }));
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || unavailable) return;
    const form = event.currentTarget;
    const required = Array.from(
      form.querySelectorAll<HTMLInputElement>("input[required]"),
    );
    const errors = Object.fromEntries(
      required.map((input) => [input.name, fieldError(input)]),
    );
    setInvalid(errors);
    const firstInvalid = required.find((input) => errors[input.name]);
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }
    if (!count) {
      setError("Odaberite barem jedan proizvod.");
      return;
    }
    const data = new FormData(form);
    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      id.current ||= crypto.randomUUID();
      const response = await fetch(`${endpoint(articleId)}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: id.current,
          formToken: offer.formToken,
          revision: offer.revision,
          consent,
          website: data.get("website"),
          customer: Object.fromEntries(
            [...customerFields.map(({ name }) => name), "note"].map((name) => [
              name,
              data.get(name),
            ]),
          ),
          items: selected.map((product) => ({
            id: product.id,
            quantity: quantities[product.id],
            revision: product.revision,
          })),
        }),
      });
      const result = await response.json();
      if (response.ok) {
        setReceipt(result);
        return;
      }
      if (result.offer) {
        const available = new Set<number>(
          result.offer.products.map((product: Product) => product.id),
        );
        setQuantities((current) =>
          Object.fromEntries(
            Object.entries(current).filter(([key]) =>
              available.has(Number(key)),
            ),
          ),
        );
        updateOffer(result.offer);
        setConsent(false);
      }
      if (response.status === 404) setUnavailable(true);
      setError(result.error || "Slanje nije uspjelo. Pokušajte ponovno.");
    } catch {
      setError(
        "Potvrda slanja nije dostupna. Pokušajte ponovno s ovim obrascem.",
      );
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <section
      className="my-travel-map my-travel-map__order"
      id={sectionId}
      tabIndex={-1}
      aria-labelledby="my-travel-map-heading"
    >
      <h2 id="my-travel-map-heading">Naručite {offer.partnerName} karte</h2>
      <div role="status">
        {receipt && (
          <p
            className="my-travel-map__confirmation"
            ref={confirmation}
            tabIndex={-1}
          >
            {receipt.simulated
              ? "Probna narudžba uspješno je obrađena bez slanja e-maila."
              : "Vaša narudžba proslijeđena je partneru."}
            {" Broj narudžbe "}
            <strong>{receipt.orderId}</strong>
          </p>
        )}
      </div>
      {!receipt && (
        <form onSubmit={submit} aria-busy={busy} noValidate>
          <p className="my-travel-map__delivery">
            <Truck size={21} aria-hidden /> Dostava putem službe {offer.carrier}{" "}
            ({offer.shippingCountry}) · Plaćanje {offer.paymentMethod}
          </p>
          <p>
            Za dostavu u inozemstvo{" "}
            <a href={`mailto:${offer.contactEmail}`}>kontaktirajte partnera</a>.
          </p>
          <fieldset disabled={busy || unavailable}>
            <legend>Odaberite karte</legend>
            <div className="my-travel-map__products">
              {offer.products.map((product) => (
                <article className="my-travel-map__product" key={product.id}>
                  <ProductGallery product={product} />
                  <div className="my-travel-map__product-content">
                    <h3>{product.name}</h3>
                    <strong>{money(product.priceCents)}</strong>
                    {product.description && <p>{product.description}</p>}
                    <div
                      className="my-travel-map__quantity"
                      role="group"
                      aria-label={`Odabir količine za ${product.name}`}
                    >
                      <button
                        type="button"
                        aria-label={`Smanji količinu za ${product.name}`}
                        disabled={!quantityFor(product.id)}
                        onClick={() =>
                          setQuantity(product.id, quantityFor(product.id) - 1)
                        }
                      >
                        <Minus size={16} weight="bold" aria-hidden />
                      </button>
                      <input
                        aria-label={`Količina za ${product.name}`}
                        type="number"
                        min={0}
                        max={99}
                        step={1}
                        value={quantityFor(product.id)}
                        onChange={(event) => {
                          const quantity = event.currentTarget.valueAsNumber;
                          if (
                            Number.isNaN(quantity) ||
                            (Number.isInteger(quantity) &&
                              quantity >= 0 &&
                              quantity <= 99)
                          ) {
                            setQuantity(product.id, quantity || 0);
                          }
                        }}
                      />
                      <button
                        type="button"
                        aria-label={`Povećaj količinu za ${product.name}`}
                        disabled={quantityFor(product.id) >= 99}
                        onClick={() =>
                          setQuantity(product.id, quantityFor(product.id) + 1)
                        }
                      >
                        <Plus size={16} weight="bold" aria-hidden />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </fieldset>
          <div className="my-travel-map__checkout">
            <fieldset disabled={busy || unavailable}>
              <legend>Podaci za dostavu</legend>
              <div className="my-travel-map__fields">
                {customerFields.map(
                  ({ name, label, autocomplete, maxLength, ...input }) => (
                    <div key={name} className="my-travel-map__field">
                      <label htmlFor={`map-${name}`}>
                        {label}{" "}
                        <span className="my-travel-map__required" aria-hidden>
                          *
                        </span>
                      </label>
                      <input
                        id={`map-${name}`}
                        name={name}
                        autoComplete={autocomplete}
                        maxLength={maxLength}
                        required
                        {...input}
                        aria-invalid={Boolean(invalid[name])}
                        aria-describedby={
                          [
                            invalid[name] && `map-error-${name}`,
                            name === "email" && "map-email-hint",
                          ]
                            .filter(Boolean)
                            .join(" ") || undefined
                        }
                        onChange={(event) => correctField(event.currentTarget)}
                      />
                      {invalid[name] && (
                        <small
                          className="my-travel-map__field-error"
                          id={`map-error-${name}`}
                        >
                          {invalid[name]}
                        </small>
                      )}
                      {name === "email" && (
                        <small
                          className="my-travel-map__field-hint"
                          id="map-email-hint"
                        >
                          Na ovu adresu {offer.sellerName} šalje potvrdu nakon
                          obrade narudžbe.
                        </small>
                      )}
                    </div>
                  ),
                )}
                <label className="my-travel-map__note">
                  Napomena (nije obavezna)
                  <textarea name="note" rows={3} maxLength={1000} />
                </label>
              </div>
              <div hidden>
                <label>
                  Web-stranica
                  <input name="website" autoComplete="off" tabIndex={-1} />
                </label>
              </div>
            </fieldset>
            <aside
              className="my-travel-map__summary"
              aria-label="Pregled narudžbe"
            >
              <h3>Pregled narudžbe</h3>
              {count > 0 ? (
                <ul>
                  {selected.map((product) => (
                    <li key={product.id}>
                      {quantities[product.id]} × {product.name} (
                      {money(product.priceCents)} po komadu)
                    </li>
                  ))}
                </ul>
              ) : (
                <p>Odaberite barem jednu kartu.</p>
              )}
              <dl>
                <div>
                  <dt>Međuzbroj</dt>
                  <dd>{money(subtotal)}</dd>
                </div>
                <div>
                  <dt>Dostava</dt>
                  <dd>{money(shipping)}</dd>
                </div>
                <div>
                  <dt>Ukupno</dt>
                  <dd aria-live="polite">{money(subtotal + shipping)}</dd>
                </div>
              </dl>
              {count > 0 && shipping > 0 && remaining && (
                <p>
                  {remaining === 1
                    ? "Dodajte još jednu kartu za besplatnu dostavu."
                    : `Dodajte još ${remaining} kom. za besplatnu dostavu.`}
                </p>
              )}
            </aside>
          </div>
          <p>
            Vaši osobni podaci prosljeđuju se tvrtki {offer.sellerName} u svrhu
            obrade i isporuke narudžbe.
          </p>
          <p>
            Prodavatelj i voditelj obrade osobnih podataka je {offer.sellerName}
            <br />
            putujEM s travEM je promotivni partner koji može ostvariti
            partnersku proviziju.
          </p>
          <label className="my-travel-map__consent">
            <input
              name="consent"
              type="checkbox"
              required
              checked={consent}
              disabled={busy || unavailable}
              aria-invalid={Boolean(invalid.consent)}
              aria-describedby={
                invalid.consent ? "map-error-consent" : undefined
              }
              onChange={(event) => {
                setConsent(event.target.checked);
                correctField(event.currentTarget);
              }}
            />
            <span>
              Potvrđujem da sam upoznat/a s{" "}
              <a href={offer.termsUrl} target="_blank" rel="noreferrer">
                uvjetima kupnje
              </a>{" "}
              i{" "}
              <a href={offer.privacyUrl} target="_blank" rel="noreferrer">
                informacijama o privatnosti
              </a>
              .{" "}
              <span className="my-travel-map__required" aria-hidden>
                *
              </span>
              {invalid.consent && (
                <small
                  className="my-travel-map__field-error"
                  id="map-error-consent"
                >
                  {invalid.consent}
                </small>
              )}
            </span>
          </label>
          {error && <p role="alert">{error}</p>}
          <button
            type="submit"
            className="my-travel-map__action"
            disabled={busy || unavailable}
          >
            {busy ? "Slanje narudžbe…" : "Naruči uz obvezu plaćanja"}
          </button>
        </form>
      )}
    </section>
  );
}
