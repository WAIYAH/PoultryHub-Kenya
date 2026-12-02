import { describe, expect, it } from "vitest";

import { getServices } from "@/services";

import { productJsonLd, variantUrl } from "./product-seo";

async function product(slug: string) {
  const found = await getServices().catalog.getProduct(slug);
  if (!found) throw new Error(`No sample product ${slug}`);
  return found;
}

describe("productJsonLd (SEO-02)", () => {
  it("describes a single-variant product as a Product with one offer", async () => {
    const feeder = await product("hanging-feeder");
    const data = productJsonLd(feeder);
    expect(data).toMatchObject({
      "@type": "Product",
      name: "Galvanised hanging feeder (10 kg)",
      sku: feeder.variants[0]?.sku,
      offers: { "@type": "Offer", priceCurrency: "KES", price: "1200.00" },
    });
    expect(data).not.toHaveProperty("hasVariant");
  });

  it("describes several variants as a ProductGroup, each preselectable by its own URL", async () => {
    const eggs = await product("farm-fresh-eggs");
    const data = productJsonLd(eggs);
    expect(data).toMatchObject({
      "@type": "ProductGroup",
      productGroupID: eggs.id,
      variesBy: "https://schema.org/size",
    });
    const variants = data.hasVariant as Record<string, unknown>[];
    expect(variants).toHaveLength(eggs.variants.length);
    for (const [index, variant] of eggs.variants.entries()) {
      expect(variants[index]).toMatchObject({
        "@type": "Product",
        name: `Farm fresh eggs (${variant.name})`,
        sku: variant.sku,
        size: variant.name,
        offers: {
          price: (variant.priceMinor / 100).toFixed(2),
          url: variantUrl("farm-fresh-eggs", variant.sku),
        },
      });
    }
    expect(variantUrl("farm-fresh-eggs", "EGG TRAY/L")).toMatch(
      /\/products\/farm-fresh-eggs\?variant=EGG%20TRAY%2FL$/,
    );
  });

  it("gives enquiry-only products no offer, because their price is indicative", async () => {
    const data = productJsonLd(await product("regular-egg-supply"));
    expect(data["@type"]).toBe("Product");
    expect(data).not.toHaveProperty("offers");
  });

  it("invents nothing: no brand, ratings, reviews or shipping details", async () => {
    const serialised = JSON.stringify(productJsonLd(await product("live-broilers")));
    for (const field of ["brand", "aggregateRating", "review", "shippingDetails"]) {
      expect(serialised).not.toContain(`"${field}"`);
    }
  });
});
