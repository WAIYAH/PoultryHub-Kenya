import { ContactView } from "@/features/content/components/contact-view";
import { businessJsonLd, pageMeta } from "@/lib/seo";

import type { Route } from "./+types/contact";

// Contact (CNT-01, CNT-02): pre-rendered; contact details come from the root loader's settings.

export const meta: Route.MetaFunction = ({ matches }) => {
  const settings = matches[0].loaderData?.settings;
  return pageMeta({
    title: "Contact us",
    description:
      "Call, WhatsApp or send us a message about orders, bulk quotes, farm visits or anything else.",
    path: "/contact",
    // The same business entity as on Home (same @id), where people look for the address (SEO-03).
    jsonLd: settings ? businessJsonLd(settings) : undefined,
  });
};

export default function ContactRoute() {
  return <ContactView />;
}
