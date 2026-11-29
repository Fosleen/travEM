const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const { chromium } = require("@playwright/test");
const sass = require("sass");
const ts = require("typescript");

const component = path.join(
  __dirname,
  "../components/user/pages/article/MyTravelMap",
);
const css = sass.compile(component + ".scss").css;

function browserBundle() {
  const modules = {};
  for (const [name, filename] of Object.entries({
    react: "react/cjs/react.development.js",
    "react/jsx-runtime": "react/cjs/react-jsx-runtime.development.js",
    "react-dom": "react-dom/cjs/react-dom.development.js",
    "react-dom/client": "react-dom/cjs/react-dom-client.development.js",
    scheduler: "scheduler/cjs/scheduler.development.js",
  })) {
    const dependency = filename.split("/")[0];
    const root = path.dirname(require.resolve(dependency + "/package.json"));
    modules[name] = fs.readFileSync(
      path.join(root, filename.slice(dependency.length + 1)),
      "utf8",
    );
  }
  modules["@/utils/api"] = 'exports.apiUrl = "https://fixture.test/api";';
  modules["@phosphor-icons/react"] =
    'for (const name of ["ArrowDown", "CaretLeft", "CaretRight", "Minus", "Plus", "Truck"]) exports[name] = () => null;';
  modules["./MyTravelMap.scss"] = "";
  modules.component = ts.transpileModule(
    fs.readFileSync(component + ".tsx", "utf8"),
    {
      compilerOptions: {
        jsx: ts.JsxEmit.ReactJSX,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  return `
    const process = { env: { NODE_ENV: "development" } };
    const modules = ${JSON.stringify(modules)};
    const cache = {};
    function require(name) {
      if (!cache[name]) {
        const module = cache[name] = { exports: {} };
        new Function("require", "module", "exports", "process", modules[name])(require, module, module.exports, process);
      }
      return cache[name].exports;
    }
    const React = require("react");
    const { createRoot } = require("react-dom/client");
    const { useMyTravelMap, MyTravelMapBanner, MyTravelMapOrder } = require("component");
    function ArticleFixture() {
      const { offer, updateOffer } = useMyTravelMap(42, true);
      if (!offer) return null;
      return React.createElement(React.Fragment, null,
        React.createElement(MyTravelMapBanner, { offer }),
        React.createElement("p", { style: { minHeight: 600 } }, "Sadržaj članka"),
        React.createElement(MyTravelMapOrder, { articleId: 42, offer, updateOffer })
      );
    }
    createRoot(document.getElementById("root")).render(React.createElement(ArticleFixture));
  `;
}

const offer = {
  formToken: "fixture",
  revision: "v1",
  partnerName: "Test partner",
  sellerName: "Test seller",
  contactEmail: "partner@example.test",
  shippingCents: 600,
  freeShippingQuantity: 3,
  carrier: "Carrier",
  paymentMethod: "pouzećem",
  shippingCountry: "Hrvatska",
  termsUrl: "https://example.test/terms",
  privacyUrl: "https://example.test/privacy",
  bannerText: "Karte za putovanja",
  ctaText: "Pogledaj karte",
  products: Array.from({ length: 10 }, (_, index) => ({
    id: index + 1,
    name: `Karta ${index + 1}`,
    priceCents: 1000 + index * 100,
    revision: "product",
    imageUrls:
      index === 0
        ? ["https://fixture.test/cover.png", "https://fixture.test/detail.png"]
        : [],
  })),
};

test("responsive article form, price reconfirmation and mock receipt", async (t) => {
  const browser = await chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL,
  });
  t.after(() => browser.close());
  for (const width of [375, 1200]) {
    const page = await browser.newPage({
      viewport: { width, height: 800 },
      reducedMotion: "reduce",
    });
    t.after(() => page.close());
    const submitted = [];
    await page.route("https://fixture.test/**", async (route) => {
      const url = route.request().url();
      if (url === "https://fixture.test/") {
        return route.fulfill({
          contentType: "text/html",
          body: '<meta name="viewport" content="width=device-width"><main id="root"></main>',
        });
      }
      if (url.endsWith("/42")) return route.fulfill({ json: offer });
      if (url.endsWith(".png")) return route.fulfill({ status: 204 });
      const body = route.request().postDataJSON();
      submitted.push(body);
      if (submitted.length === 1) {
        return route.fulfill({
          status: 409,
          json: {
            error: "Ponuda se promijenila.",
            offer: {
              ...offer,
              revision: "v2",
              products: offer.products.map((product) => ({
                ...product,
                priceCents: product.priceCents + 100,
              })),
            },
          },
        });
      }
      return route.fulfill({ json: { orderId: body.id, simulated: true } });
    });
    await page.goto("https://fixture.test/");
    await page.addStyleTag({ content: css });
    await page.addScriptTag({ content: browserBundle() });
    const cta = page.getByRole("link", { name: "Naruči karte" });
    await cta.waitFor();
    assert.equal(await page.getByRole("spinbutton").count(), 10);
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    const checkout = page.locator(".my-travel-map__checkout");
    const columns = await checkout.evaluate(
      (element) =>
        getComputedStyle(element).gridTemplateColumns.split(" ").length,
    );
    assert.equal(columns, width < 650 ? 1 : 2);
    const productColumns = await page
      .locator(".my-travel-map__products")
      .evaluate(
        (element) =>
          getComputedStyle(element).gridTemplateColumns.split(" ").length,
      );
    assert.equal(productColumns, width < 650 ? 1 : 2);
    assert.equal(
      await page
        .locator(".my-travel-map__slides img")
        .first()
        .evaluate((image) => getComputedStyle(image).objectFit),
      "cover",
    );
    assert.equal(
      await page
        .locator(".my-travel-map__partner")
        .evaluate((label) => getComputedStyle(label).color),
      "rgb(255, 255, 255)",
    );
    assert.equal(
      await cta.evaluate((link) => getComputedStyle(link).color),
      "rgb(255, 255, 255)",
    );
    assert.equal(
      await page
        .locator(".my-travel-map__banner")
        .evaluate((banner) => getComputedStyle(banner).minHeight),
      width > 1024 ? "0px" : "295px",
    );
    assert.match(
      await page.locator("#map-email-hint").innerText(),
      /Test seller šalje potvrdu nakon obrade/,
    );

    await cta.focus();
    await page.keyboard.press("Enter");
    assert.equal(
      await page.evaluate(() => document.activeElement.id),
      "my-travel-map-order",
    );
    await page
      .getByRole("button", {
        name: "Sljedeća fotografija za Karta 1",
        exact: true,
      })
      .click();
    assert.equal(await page.getByText("2 / 2", { exact: true }).count(), 1);
    await page
      .getByRole("button", {
        name: "Prethodna fotografija za Karta 1",
        exact: true,
      })
      .click();
    assert.equal(await page.getByText("1 / 2", { exact: true }).count(), 1);
    await page
      .getByRole("button", { name: "Povećaj količinu za Karta 1", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Smanji količinu za Karta 1", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Povećaj količinu za Karta 1", exact: true })
      .click();
    await page
      .getByRole("spinbutton", { name: "Količina za Karta 2", exact: true })
      .fill("1");
    await page
      .getByText("Dodajte još jednu kartu za besplatnu dostavu.")
      .waitFor();
    await page
      .getByRole("spinbutton", { name: "Količina za Karta 2", exact: true })
      .fill("2");
    assert.match(
      await page
        .getByRole("complementary", { name: "Pregled narudžbe" })
        .innerText(),
      /32,00/,
    );
    const submit = page.getByRole("button", {
      name: "Naruči uz obvezu plaćanja",
    });
    await submit.click();
    assert.equal(await page.locator("input[aria-invalid=true]").count(), 7);
    assert.equal(
      await page.evaluate(() => document.activeElement.id),
      "map-name",
    );
    assert.equal(submitted.length, 0);
    for (const [label, value] of Object.entries({
      "Ime i prezime": "Test Buyer",
      "Ulica i kućni broj": "Test 7",
      "Poštanski broj": "10000",
      Grad: "Zagreb",
      "Kontakt telefon": "0911234567",
      "E-mail adresa": "buyer@example.test",
    }))
      await page.getByRole("textbox", { name: label, exact: true }).fill(value);
    await page.getByRole("checkbox").check();
    assert.equal(await page.locator("input[aria-invalid=true]").count(), 0);
    await submit.click();
    await page
      .getByRole("alert")
      .filter({ hasText: "Ponuda se promijenila." })
      .waitFor();
    assert.equal(
      await page.getByLabel("Ime i prezime").inputValue(),
      "Test Buyer",
    );
    assert.equal(await page.getByRole("checkbox").isChecked(), false);
    assert.match(
      await page
        .getByRole("complementary", { name: "Pregled narudžbe" })
        .innerText(),
      /35,00/,
    );
    await page.getByRole("checkbox").check();
    await submit.click();
    await page.getByText(/Probna narudžba uspješno je obrađena/).waitFor();
    const confirmation = page.locator(".my-travel-map__confirmation");
    assert.equal(
      await confirmation.evaluate(
        (element) => document.activeElement === element,
      ),
      true,
    );
    assert.equal(
      await confirmation.evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        return bounds.top >= 0 && bounds.bottom <= innerHeight;
      }),
      true,
    );
    assert.deepEqual(
      submitted.map(({ revision }) => revision),
      ["v1", "v2"],
    );
    assert.equal(submitted[0].id, submitted[1].id);
  }
});
