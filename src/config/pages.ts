// Registry of pages that are scaffolded but not yet built. The shared placeholder route uses it
// for titles; each entry is removed when its real route module lands (TASKS.md).

export type DeliveryPhase = 2 | "2C" | 3 | 4 | 5;

export interface PageInfo {
  title: string;
  summary: string;
  phase: DeliveryPhase;
}

export const pageRegistry = {
  "admin-overview": {
    title: "Overview",
    summary: "Sales, orders and stock at a glance.",
    phase: "2C",
  },
  "admin-orders": { title: "Orders", summary: "Find and process orders.", phase: "2C" },
  "admin-order-new": {
    title: "New order",
    summary: "Record a phone, WhatsApp or walk-in order.",
    phase: "2C",
  },
  "admin-order": { title: "Order details", summary: "Process one order.", phase: "2C" },
  "admin-products": { title: "Products", summary: "Catalogue management.", phase: "2C" },
  "admin-product-new": { title: "New product", summary: "Create a product.", phase: "2C" },
  "admin-product": { title: "Edit product", summary: "Edit a product.", phase: "2C" },
  "admin-categories": { title: "Categories", summary: "Product categories.", phase: "2C" },
  "admin-inventory": { title: "Inventory", summary: "Stock levels and adjustments.", phase: "2C" },
  "admin-inventory-movements": {
    title: "Stock movements",
    summary: "The stock ledger.",
    phase: "2C",
  },
  "admin-customers": { title: "Customers", summary: "Customer accounts.", phase: "2C" },
  "admin-customer": { title: "Customer details", summary: "One customer.", phase: "2C" },
  "admin-payments": { title: "Payments", summary: "Payments and review queues.", phase: "2C" },
  "admin-payment": { title: "Payment details", summary: "One payment.", phase: "2C" },
  "admin-promotions": { title: "Promotions", summary: "Discount codes.", phase: "2C" },
  "admin-delivery": { title: "Delivery", summary: "Zones, areas and pick-up points.", phase: "2C" },
  "admin-content": { title: "Content", summary: "Home page and site content.", phase: "2C" },
  "admin-content-faqs": { title: "FAQs", summary: "Frequently asked questions.", phase: "2C" },
  "admin-content-testimonials": {
    title: "Testimonials",
    summary: "Consented testimonials.",
    phase: "2C",
  },
  "admin-content-pages": {
    title: "Policy pages",
    summary: "Privacy, terms and other pages.",
    phase: "2C",
  },
  "admin-blog": { title: "Blog", summary: "Articles.", phase: "2C" },
  "admin-blog-new": { title: "New article", summary: "Write an article.", phase: "2C" },
  "admin-blog-post": { title: "Edit article", summary: "Edit an article.", phase: "2C" },
  "admin-messages": { title: "Messages", summary: "Contact form inbox.", phase: "2C" },
  "admin-analytics": {
    title: "Analytics",
    summary: "Sales, products and the shop funnel.",
    phase: "2C",
  },
  "admin-reports": { title: "Reports", summary: "Sales and inventory reports.", phase: "2C" },
  "admin-report": {
    title: "Report",
    summary: "One report: table, chart, CSV and print.",
    phase: "2C",
  },
  "admin-documents": {
    title: "Documents",
    summary: "Receipts, invoices and other documents.",
    phase: "2C",
  },
  "admin-document": { title: "Document", summary: "View and print one document.", phase: "2C" },
  "admin-quotes": { title: "Quotations", summary: "Quotations for customers.", phase: "2C" },
  "admin-quote-new": { title: "New quotation", summary: "Build a quotation.", phase: "2C" },
  "admin-quote": { title: "Quotation", summary: "One quotation.", phase: "2C" },
  "admin-settings": { title: "Settings", summary: "Business and order settings.", phase: "2C" },
  "admin-team": { title: "Team", summary: "Staff and roles.", phase: "2C" },
  "admin-audit-log": { title: "Audit log", summary: "Privileged actions.", phase: "2C" },
} as const satisfies Record<string, PageInfo>;

export type PageId = keyof typeof pageRegistry;

export function getPageInfo(id: string | undefined): PageInfo | undefined {
  return id !== undefined && id in pageRegistry ? pageRegistry[id as PageId] : undefined;
}
