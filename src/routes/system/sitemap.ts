import { PRERENDERED_STATIC_PATHS } from "@/config/prerender";
import { loadDynamicPrerenderPaths } from "@/config/prerender-data";
import { absoluteUrl } from "@/lib/seo";
import { getServices } from "@/services";
import type { ImageAsset, PolicySlug } from "@/types/domain";

// Pre-rendered to build/client/sitemap.xml (spike S3). Lists every public, indexable URL
// (ARCHITECTURE.md §11, SEO-04). `lastmod` only where it is accurate, because search engines
// ignore it once it proves unreliable: products and posts by their last update, categories by
// their most recently updated product, policies by their last legal review. Static pages have
// none. Product and article images are listed for image search. Only pre-rendered pages are
// listed, from the same source as pre-rendering, so every URL answers 200: a page published after
// the build joins the sitemap when the next build renders it.

const POLICY_SLUGS: PolicySlug[] = ["privacy", "terms", "delivery-and-returns", "payments"];

function escapeXml(value: string): string {
  return value.replace(/[<>&'"]/g, (char) => `&#${char.charCodeAt(0)};`);
}

interface Entry {
  path: string;
  lastmod?: string;
  images?: string[];
}

const day = (timestamp: string) => timestamp.slice(0, 10);

/** Category, product and article pages, which exist only if the build pre-rendered them. */
const isDynamic = (path: string) => /^\/(shop|products|blog)\/./.test(path);

function imageUrls(image: ImageAsset | null): string[] {
  return image ? [absoluteUrl(image.jpegSrc ?? image.src)] : [];
}

function urlElement({ path, lastmod, images = [] }: Entry): string {
  const parts = [
    `<loc>${escapeXml(absoluteUrl(path))}</loc>`,
    lastmod ? `<lastmod>${lastmod}</lastmod>` : "",
    ...images.map((url) => `<image:image><image:loc>${escapeXml(url)}</image:loc></image:image>`),
  ];
  return `  <url>${parts.join("")}</url>`;
}

export async function loader() {
  const { catalog, content } = getServices();
  const [categories, products, posts, policies, prerendered] = await Promise.all([
    catalog.listCategories(),
    catalog.listProducts({ pageSize: 10_000 }),
    content.listPosts({ pageSize: 10_000 }),
    Promise.all(POLICY_SLUGS.map((slug) => content.getPolicy(slug))),
    loadDynamicPrerenderPaths().then((paths) => new Set(paths)),
  ]);

  const reviewed = new Map(
    policies.flatMap((policy) =>
      policy?.lastReviewedAt ? [[`/policies/${policy.slug}`, day(policy.lastReviewedAt)]] : [],
    ),
  );
  const latestInCategory = new Map<string, string>();
  for (const product of products.items) {
    const current = latestInCategory.get(product.category.slug);
    if (!current || product.updatedAt > current) {
      latestInCategory.set(product.category.slug, product.updatedAt);
    }
  }

  const entries: Entry[] = [
    ...PRERENDERED_STATIC_PATHS.map((path) => ({ path, lastmod: reviewed.get(path) })),
    ...categories.map((category) => {
      const latest = latestInCategory.get(category.slug);
      return { path: `/shop/${category.slug}`, lastmod: latest ? day(latest) : undefined };
    }),
    ...products.items.map((product) => ({
      path: `/products/${product.slug}`,
      lastmod: day(product.updatedAt),
      images: imageUrls(product.image),
    })),
    ...posts.items.map((post) => ({
      path: `/blog/${post.slug}`,
      lastmod: day(post.updatedAt),
      images: imageUrls(post.coverImage),
    })),
  ].filter((entry) => !isDynamic(entry.path) || prerendered.has(entry.path));

  const body = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">',
    ...entries.map(urlElement),
    "</urlset>",
    "",
  ].join("\n");

  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
