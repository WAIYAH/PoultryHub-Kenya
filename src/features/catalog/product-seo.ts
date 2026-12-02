import { deriveAvailability } from "@/domain/availability";
import { absoluteUrl } from "@/lib/seo";
import type { Availability, ProductDetail, ProductVariant } from "@/types/domain";

// Product structured data (ARCHITECTURE.md §11, SEO-02). A product with one variant is a Product
// with its Offer. With several (pack sizes, weight bands) it is a ProductGroup whose variants each
// have a URL that opens the page with that variant selected, as Google's guidance for variants on a
// single page asks. Only real fields (NFR-SEO-1): no ratings, reviews or brand. No shipping
// details either: Google can't express Kenyan delivery zones below country level, and its "lowest
// rate applies" rule would understate most fees (API_AND_INTEGRATIONS.md §14). Enquiry-only items
// carry no offer, because their price is only indicative.

/** Query parameter that preselects a variant on the product page, by SKU. */
export const VARIANT_PARAM = "variant";

const SCHEMA_AVAILABILITY: Record<Availability, string> = {
  in_stock: "https://schema.org/InStock",
  low_stock: "https://schema.org/LimitedAvailability",
  out_of_stock: "https://schema.org/OutOfStock",
  pre_order: "https://schema.org/PreOrder",
  enquiry: "https://schema.org/InStock",
};

/** The product page with this variant selected. */
export function variantUrl(slug: string, sku: string): string {
  return absoluteUrl(`/products/${slug}?${VARIANT_PARAM}=${encodeURIComponent(sku)}`);
}

function offer(variant: ProductVariant, url: string): Record<string, unknown> {
  return {
    "@type": "Offer",
    price: (variant.priceMinor / 100).toFixed(2),
    priceCurrency: "KES",
    availability:
      SCHEMA_AVAILABILITY[deriveAvailability({ purchaseMode: "cart", variants: [variant] })],
    url,
  };
}

export function productJsonLd(product: ProductDetail): Record<string, unknown> {
  const url = absoluteUrl(`/products/${product.slug}`);
  const imagePath = product.image ? (product.image.jpegSrc ?? product.image.src) : null;
  const image = imagePath ? { image: [absoluteUrl(imagePath)] } : {};
  const shared = {
    "@context": "https://schema.org",
    name: product.name,
    description: product.shortDescription,
    category: product.category.name,
    url,
    ...image,
  };

  const [only] = product.variants;
  if (product.purchaseMode !== "cart" || !only) return { ...shared, "@type": "Product" };
  if (product.variants.length === 1) {
    return { ...shared, "@type": "Product", sku: only.sku, offers: offer(only, url) };
  }
  return {
    ...shared,
    "@type": "ProductGroup",
    productGroupID: product.id,
    variesBy: "https://schema.org/size",
    hasVariant: product.variants.map((variant) => ({
      "@type": "Product",
      name: `${product.name} (${variant.name})`,
      sku: variant.sku,
      size: variant.name,
      ...image,
      offers: offer(variant, variantUrl(product.slug, variant.sku)),
    })),
  };
}
