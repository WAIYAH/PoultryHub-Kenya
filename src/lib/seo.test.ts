import { describe, expect, it } from "vitest";

import { siteSettings } from "@/mocks/fixtures/content";

import { absoluteUrl, businessJsonLd, pageMeta } from "./seo";

describe("pageMeta", () => {
  it("gives the default link preview its size (SEO-06)", () => {
    const tags = pageMeta({ title: "Shop", description: "All products", path: "/shop" });
    expect(tags).toContainEqual({ property: "og:image:width", content: "1200" });
    expect(tags).toContainEqual({ property: "og:image:height", content: "630" });
  });

  it("leaves the size out when an image doesn't give one", () => {
    const tags = pageMeta({
      title: "Eggs",
      description: "Eggs",
      path: "/products/eggs",
      image: { url: "/images/eggs.jpg", alt: "Eggs" },
    });
    expect(tags).toContainEqual({ property: "og:image:alt", content: "Eggs" });
    expect(JSON.stringify(tags)).not.toContain("og:image:width");
  });
});

describe("businessJsonLd (SEO-03)", () => {
  it("is an Organization until the business supplies an address", () => {
    const data = businessJsonLd(siteSettings);
    expect(data["@type"]).toBe("Organization");
    expect(data["@id"]).toMatch(/\/#business$/);
    for (const field of ["address", "geo", "telephone", "hasMerchantReturnPolicy"]) {
      expect(data).not.toHaveProperty(field);
    }
  });

  it("becomes a LocalBusiness with a postal address, map pin and map link", () => {
    const data = businessJsonLd({
      ...siteSettings,
      phone: "+254712345678",
      address: { streetAddress: null, town: "Ruiru", county: "Kiambu" },
      geo: { latitude: -1.14551, longitude: 36.96042 },
      mapUrl: "https://maps.example.com/farm",
    });
    expect(data).toMatchObject({
      "@type": "LocalBusiness",
      telephone: "+254712345678",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Ruiru",
        addressRegion: "Kiambu",
        addressCountry: "KE",
      },
      geo: { "@type": "GeoCoordinates", latitude: -1.14551, longitude: 36.96042 },
      hasMap: "https://maps.example.com/farm",
    });
    expect(data.address).not.toHaveProperty("streetAddress");
  });

  it("links the returns policy only once it has been reviewed (BR-32)", () => {
    const draft = businessJsonLd(siteSettings, {
      returnsPolicy: { slug: "delivery-and-returns", lastReviewedAt: null },
    });
    expect(draft).not.toHaveProperty("hasMerchantReturnPolicy");

    const reviewed = businessJsonLd(siteSettings, {
      returnsPolicy: { slug: "delivery-and-returns", lastReviewedAt: "2026-11-30T09:00:00Z" },
    });
    expect(reviewed.hasMerchantReturnPolicy).toEqual({
      "@type": "MerchantReturnPolicy",
      merchantReturnLink: absoluteUrl("/policies/delivery-and-returns"),
    });
  });
});
