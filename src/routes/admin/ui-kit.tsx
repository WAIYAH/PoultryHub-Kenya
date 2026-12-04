import { AlertTriangle, ClipboardList, Download, Inbox, PackageX, Printer } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Link, useSearchParams, type MetaFunction } from "react-router";

import { EmptyState } from "@/components/shared/empty-state";
import { TextAreaField, TextField } from "@/components/shared/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { eatDayKey, formatDateTime } from "@/domain/dates";
import { formatKES } from "@/domain/money";
import {
  ADMIN_FULFILMENT,
  ADMIN_ORDER_STATUS,
  ADMIN_PAYMENT_METHOD,
  ADMIN_PAYMENT_STATUS,
  AdminPageHeader,
  BulkActionBar,
  ChartCard,
  ColumnChart,
  ConfirmDialog,
  DataTable,
  DateRangePicker,
  DetailHeader,
  DetailLayout,
  DetailPanel,
  FilterBar,
  FilterSelect,
  FormSection,
  KpiCard,
  KpiGrid,
  ListPagination,
  RankingChart,
  SaveBar,
  SavedViewTabs,
  TrendChart,
  UnsavedChangesGuard,
  useDateRange,
  useListState,
  type DataTableColumn,
  type FilterChip,
  type ListConfig,
  type SavedView,
} from "@/features/admin";
// Dev-only SAMPLE data, deliberately not part of the feature's public index.
import { dayLabel, sampleOrders, summarize, type KitOrder } from "@/features/admin/dev/kit-data";
import { csvFileName, downloadCsv, toCsv } from "@/lib/csv";
import { notifySuccess } from "@/lib/notify";
import { pageMeta } from "@/lib/seo";
import { cn } from "@/lib/utils";
import type { OrderStatus } from "@/types/domain";

// The admin UI kit on SAMPLE data (P2C-07), for reviewing each page template at 360, 768 and
// 1280 px before the modules are built (DESIGN_SYSTEM.md §9.6). Development and staging builds
// only (src/routes.ts). Nothing here is saved: actions only show what they would do.

export const meta: MetaFunction = ({ location }) =>
  pageMeta({
    title: "Admin UI kit",
    description: "The admin page templates on sample data.",
    path: location.pathname,
    noindex: true,
  });

const TEMPLATES = [
  { id: "dashboard", label: "Dashboard" },
  { id: "list", label: "List" },
  { id: "detail", label: "Detail" },
  { id: "form", label: "Form" },
] as const;

type TemplateId = (typeof TEMPLATES)[number]["id"];

function useSampleOrders(): KitOrder[] {
  // Generated once per visit; newest first, like the admin services return them.
  return useMemo(() => sampleOrders(new Date()), []);
}

function StatusBadge({ status }: { status: OrderStatus }) {
  const { label, tone } = ADMIN_ORDER_STATUS[status];
  return <Badge variant={tone}>{label}</Badge>;
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

function DashboardTemplate({ orders }: { orders: KitOrder[] }) {
  const [period, setPeriod] = useDateRange("30d");
  const current = useMemo(() => summarize(orders, period.range), [orders, period.range]);
  const previous = useMemo(
    () => (period.comparison ? summarize(orders, period.comparison.range) : null),
    [orders, period.comparison],
  );
  const pending = orders.filter((order) => order.status === "pending").length;
  const awaiting = orders.filter((order) => order.status === "confirmed").length;
  const review = orders.filter((order) => order.needsReview).length;
  const comparisonLabel = period.comparison?.label ?? "";

  const trend = current.daily.map((day, index) => ({
    label: dayLabel(day.day),
    value: day.revenueMinor,
    comparison: previous ? (previous.daily[index]?.revenueMinor ?? 0) : undefined,
  }));
  const perDay = current.daily.map((day, index) => ({
    label: dayLabel(day.day),
    value: day.orders,
    comparison: previous ? (previous.daily[index]?.orders ?? 0) : undefined,
  }));
  const compare = (now: number, before: number | undefined, goodWhen?: "up" | "down") =>
    before === undefined
      ? null
      : { current: now, previous: before, label: comparisonLabel, goodWhen };

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        title="Overview"
        description="How the business is doing, and what needs you today."
        actions={<DateRangePicker value={period} onChange={setPeriod} />}
      />
      <div className="flex flex-col gap-6">
        <KpiGrid label="Key figures">
          <KpiCard
            label="Net paid revenue"
            value={formatKES(current.revenueMinor)}
            comparison={compare(current.revenueMinor, previous?.revenueMinor)}
            trend={current.daily.map((day) => day.revenueMinor)}
          />
          <KpiCard
            label="Orders placed"
            value={current.orders.toLocaleString("en-KE")}
            comparison={compare(current.orders, previous?.orders)}
            trend={current.daily.map((day) => day.orders)}
            href="/admin/ui-kit?template=list"
          />
          <KpiCard
            label="Average order value"
            value={formatKES(current.averageMinor)}
            comparison={compare(current.averageMinor, previous?.averageMinor)}
          />
          <KpiCard
            label="Pending payments"
            value={pending.toLocaleString("en-KE")}
            hint="Right now, across all days"
            href="/admin/ui-kit?template=list&status=pending"
          />
        </KpiGrid>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="flex min-w-0 flex-col gap-6">
            <ChartCard
              title="Sales trend"
              summary={`Net paid revenue of ${formatKES(current.revenueMinor)} over ${current.daily.length} days.`}
              status="success"
              emptyText={current.revenueMinor === 0 ? "No paid sales in this period." : null}
              table={{
                columns: [
                  { header: "Day" },
                  { header: "Revenue", align: "end" },
                  ...(previous ? [{ header: "Comparison", align: "end" as const }] : []),
                ],
                rows: trend.map((point) => [
                  point.label,
                  formatKES(point.value),
                  ...(point.comparison === undefined ? [] : [formatKES(point.comparison)]),
                ]),
              }}
            >
              <TrendChart
                data={trend}
                seriesLabel="This period"
                comparisonLabel={comparisonLabel}
                format={formatKES}
              />
            </ChartCard>
            <div className="grid gap-6 2xl:grid-cols-2">
              <ChartCard
                title="Best sellers"
                summary={
                  current.bestSellers[0]
                    ? `${current.bestSellers[0].label} sold the most units.`
                    : undefined
                }
                status="success"
                emptyText={current.bestSellers.length === 0 ? "Nothing sold in this period." : null}
                table={{
                  columns: [{ header: "Product" }, { header: "Units", align: "end" }],
                  rows: current.bestSellers.map((item) => [item.label, item.value]),
                }}
              >
                <RankingChart
                  data={current.bestSellers}
                  format={(n) => n.toLocaleString("en-KE")}
                />
              </ChartCard>
              <ChartCard
                title="Orders per day"
                summary={`${current.orders.toLocaleString("en-KE")} orders placed.`}
                status="success"
                emptyText={current.orders === 0 ? "No orders in this period." : null}
                table={{
                  columns: [{ header: "Day" }, { header: "Orders", align: "end" }],
                  rows: perDay.map((point) => [point.label, point.value]),
                }}
              >
                <ColumnChart
                  data={perDay}
                  seriesLabel="Orders"
                  comparisonLabel={comparisonLabel}
                  format={(n) => n.toLocaleString("en-KE")}
                />
              </ChartCard>
            </div>
          </div>
          {/* "Needs attention" comes first on phones (DESIGN_SYSTEM.md §9.6). */}
          <section
            aria-labelledby="needs-attention"
            className="flex flex-col gap-3 rounded-lg bg-white p-4 shadow-card max-lg:order-first sm:p-5"
          >
            <h2 id="needs-attention" className="text-h3 text-ink-900">
              Needs attention
            </h2>
            <ul className="flex flex-col divide-y divide-line">
              {[
                { label: "Orders to confirm or pay", count: pending, status: "pending" },
                { label: "Confirmed, not started", count: awaiting, status: "confirmed" },
                { label: "Payments to review", count: review, status: null },
              ].map((item) => (
                <li key={item.label}>
                  <Link
                    to={`/admin/ui-kit?template=list${item.status ? `&status=${item.status}` : ""}`}
                    className="flex min-h-12 items-center justify-between gap-3 rounded-sm py-2 text-sm hover:text-forest-800 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <span className="flex items-center gap-2 text-ink-900">
                      <AlertTriangle aria-hidden="true" className="size-4 text-warning-fg" />
                      {item.label}
                    </span>
                    <Badge variant={item.count > 0 ? "warning" : "neutral"}>{item.count}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

const PAGE_SIZE = 20;

const LIST_CONFIG: ListConfig = {
  filters: ["status", "method", "fulfilment"],
  sortable: ["placed_at", "total"],
  defaultSort: { id: "placed_at", dir: "desc" },
};

const VIEWS: readonly SavedView[] = [
  { id: "all", label: "All orders", query: "" },
  { id: "to-process", label: "To process", query: "status=confirmed" },
  { id: "pending", label: "Awaiting payment", query: "status=pending" },
  { id: "deliveries", label: "Out for delivery", query: "status=dispatched&fulfilment=delivery" },
];

const STATUS_OPTIONS = Object.entries(ADMIN_ORDER_STATUS).map(([value, { label }]) => ({
  value,
  label,
}));
const METHOD_OPTIONS = Object.entries(ADMIN_PAYMENT_METHOD).map(([value, label]) => ({
  value,
  label,
}));
const FULFILMENT_OPTIONS = Object.entries(ADMIN_FULFILMENT).map(([value, label]) => ({
  value,
  label,
}));

const COLUMNS: readonly DataTableColumn<KitOrder>[] = [
  { id: "order", header: "Order", cell: (order) => order.orderNumber, card: "title" },
  {
    id: "placed_at",
    header: "Placed",
    cell: (order) => formatDateTime(order.placedAt),
    sortable: true,
    firstSort: "desc",
    sortLabels: ["Oldest first", "Newest first"],
    nowrap: true,
  },
  { id: "customer", header: "Customer", cell: (order) => order.customer.name },
  {
    id: "status",
    header: "Status",
    cell: (order) => <StatusBadge status={order.status} />,
    card: "aside",
  },
  {
    id: "payment",
    header: "Payment",
    cell: (order) => ADMIN_PAYMENT_STATUS[order.paymentStatus].label,
  },
  {
    id: "fulfilment",
    header: "Fulfilment",
    cell: (order) => ADMIN_FULFILMENT[order.fulfilmentMethod],
    card: "none",
  },
  {
    id: "total",
    header: "Total",
    cell: (order) => formatKES(order.totalMinor),
    align: "end",
    sortable: true,
    firstSort: "desc",
    sortLabels: ["Smallest total first", "Largest total first"],
    card: "aside",
  },
];

function matches(order: KitOrder, query: string): boolean {
  if (!query) return true;
  const needle = query.toLowerCase();
  const digits = query.replace(/\D/g, "");
  return (
    order.orderNumber.toLowerCase().includes(needle) ||
    order.customer.name.toLowerCase().includes(needle) ||
    (digits.length >= 4 && order.customer.phone.includes(digits))
  );
}

function exportOrders(orders: readonly KitOrder[], label: string) {
  const csv = toCsv(
    ["Order", "Placed (UTC)", "Customer", "Status", "Payment", "Fulfilment", "Total (KES)"],
    orders.map((order) => [
      order.orderNumber,
      order.placedAt,
      order.customer.name,
      ADMIN_ORDER_STATUS[order.status].label,
      ADMIN_PAYMENT_STATUS[order.paymentStatus].label,
      ADMIN_FULFILMENT[order.fulfilmentMethod],
      order.totalMinor / 100,
    ]),
  );
  downloadCsv(csvFileName(label, eatDayKey(new Date())), csv);
}

function ListTemplate({ orders }: { orders: KitOrder[] }) {
  const list = useListState(LIST_CONFIG);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // ?state=loading|error|empty previews the list's other states.
  const forced = list.params.get("state");

  const filtered = useMemo(() => {
    const { status, method, fulfilment } = list.filters;
    const rows = orders.filter(
      (order) =>
        matches(order, list.query) &&
        (!status || status.includes(order.status)) &&
        (!method || method.includes(order.paymentMethod)) &&
        (!fulfilment || fulfilment.includes(order.fulfilmentMethod)),
    );
    const dir = list.sort?.dir === "asc" ? 1 : -1;
    return list.sort?.id === "total"
      ? rows.sort((a, b) => (a.totalMinor - b.totalMinor) * dir)
      : rows.sort((a, b) => (Date.parse(a.placedAt) - Date.parse(b.placedAt)) * dir);
  }, [orders, list.filters, list.query, list.sort]);

  const shown = forced === "empty" ? [] : filtered;
  const pageRows = shown.slice((list.page - 1) * PAGE_SIZE, list.page * PAGE_SIZE);
  const status = forced === "loading" ? "pending" : forced === "error" ? "error" : "success";

  const chips: FilterChip[] = [
    ...(list.query
      ? [{ id: "q", label: `Search: ${list.query}`, onRemove: () => list.setQuery("") }]
      : []),
    ...Object.entries(list.filters).flatMap(([key, values]) =>
      values.map((value) => {
        const options =
          key === "status"
            ? STATUS_OPTIONS
            : key === "method"
              ? METHOD_OPTIONS
              : FULFILMENT_OPTIONS;
        const name = key === "status" ? "Status" : key === "method" ? "Payment" : "Fulfilment";
        const label = options.find((option) => option.value === value)?.label ?? value;
        return {
          id: `${key}:${value}`,
          label: `${name}: ${label}`,
          onRemove: () =>
            list.setFilter(
              key,
              values.filter((other) => other !== value),
            ),
        };
      }),
    ),
  ];

  return (
    <div className="flex flex-col gap-5">
      <AdminPageHeader
        title="Orders"
        meta={`${shown.length.toLocaleString("en-KE")} orders`}
        actions={
          <Button asChild>
            <Link to="/admin/ui-kit?template=form">
              <ClipboardList aria-hidden="true" />
              New order
            </Link>
          </Button>
        }
      />
      <SavedViewTabs listId="kit-orders" views={VIEWS} config={LIST_CONFIG} />
      <FilterBar
        search={{
          label: "Search orders",
          placeholder: "Order number, name or phone",
          value: list.query,
          onChange: list.setQuery,
        }}
        filters={
          <>
            <FilterSelect
              id="filter-status"
              label="Status"
              value={list.filters.status?.[0]}
              options={STATUS_OPTIONS}
              onChange={(value) => list.setFilter("status", value ? [value] : null)}
            />
            <FilterSelect
              id="filter-method"
              label="Payment method"
              value={list.filters.method?.[0]}
              options={METHOD_OPTIONS}
              onChange={(value) => list.setFilter("method", value ? [value] : null)}
            />
            <FilterSelect
              id="filter-fulfilment"
              label="Fulfilment"
              value={list.filters.fulfilment?.[0]}
              options={FULFILMENT_OPTIONS}
              onChange={(value) => list.setFilter("fulfilment", value ? [value] : null)}
            />
          </>
        }
        chips={chips}
        onClearAll={list.clearAll}
        actions={
          <Button variant="outline" onClick={() => exportOrders(shown, "orders")}>
            <Download aria-hidden="true" />
            Export CSV
          </Button>
        }
      />
      <DataTable
        caption="Orders"
        columns={COLUMNS}
        rows={pageRows}
        rowKey={(order) => order.orderNumber}
        rowLabel={(order) => `order ${order.orderNumber}`}
        rowHref={(order) => `/admin/ui-kit?template=detail&order=${order.orderNumber}`}
        status={status}
        onRetry={() => notifySuccess("Retried (demo)")}
        empty={
          <EmptyState
            icon={Inbox}
            title="No orders match"
            description="Try another search or remove a filter."
            actions={
              chips.length > 0 ? (
                <Button variant="outline" onClick={list.clearAll}>
                  Clear all filters
                </Button>
              ) : null
            }
          />
        }
        sort={list.sort}
        onSortChange={list.setSort}
        selection={{ selected, onChange: setSelected }}
      />
      <ListPagination page={list.page} pageSize={PAGE_SIZE} total={shown.length} noun="orders" />
      <BulkActionBar count={selected.size} onClear={() => setSelected(new Set())}>
        <Button
          variant="outline-inverse"
          size="sm"
          onClick={() =>
            exportOrders(
              orders.filter((order) => selected.has(order.orderNumber)),
              "selected orders",
            )
          }
        >
          <Download aria-hidden="true" />
          Export selected
        </Button>
        <Button
          variant="accent"
          size="sm"
          onClick={() => notifySuccess(`${selected.size} packing slips would print (demo)`)}
        >
          <Printer aria-hidden="true" />
          Print packing slips
        </Button>
      </BulkActionBar>
      <p className="text-sm text-ink-600">
        Preview states:{" "}
        {["loading", "error", "empty"].map((state, index) => (
          <span key={state}>
            {index > 0 ? " · " : null}
            <Link
              className="font-semibold text-forest-800 hover:underline"
              to={`?template=list&state=${state}`}
            >
              {state}
            </Link>
          </span>
        ))}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------

function DetailTemplate({ orders }: { orders: KitOrder[] }) {
  const [params] = useSearchParams();
  const [dialog, setDialog] = useState<"payment" | "cancel" | null>(null);
  const order =
    orders.find((candidate) => candidate.orderNumber === params.get("order")) ??
    orders.find((candidate) => candidate.fulfilmentMethod === "delivery");

  if (!order) {
    return <EmptyState icon={PackageX} title="No sample order" description="Nothing to show." />;
  }

  const demoAction = (message: string) => () =>
    new Promise<void>((resolve) =>
      setTimeout(() => {
        notifySuccess(message);
        resolve();
      }, 600),
    );

  return (
    <>
      <DetailLayout
        hasActionBar
        header={
          <DetailHeader
            back={{ href: "/admin/ui-kit?template=list", label: "Orders" }}
            title={order.orderNumber}
            status={<StatusBadge status={order.status} />}
            facts={[
              { label: "Placed", value: formatDateTime(order.placedAt) },
              { label: "Total", value: formatKES(order.totalMinor) },
              { label: "Payment", value: ADMIN_PAYMENT_STATUS[order.paymentStatus].label },
              { label: "Fulfilment", value: ADMIN_FULFILMENT[order.fulfilmentMethod] },
            ]}
            actions={
              <>
                <Button variant="outline" onClick={() => setDialog("cancel")}>
                  Cancel order
                </Button>
                <Button onClick={() => setDialog("payment")}>Record payment</Button>
              </>
            }
          />
        }
        aside={
          <>
            <DetailPanel title="Customer">
              <p className="font-semibold text-ink-900">{order.customer.name}</p>
              <a
                href={`tel:${order.customer.phone}`}
                className="w-fit text-sm text-forest-800 hover:underline"
              >
                {order.customer.phone}
              </a>
              {order.delivery ? (
                <p className="text-sm text-ink-700">
                  {order.delivery.addressLine}, {order.delivery.town}
                </p>
              ) : null}
            </DetailPanel>
            <DetailPanel title="Payment">
              <p className="text-sm text-ink-700">{ADMIN_PAYMENT_METHOD[order.paymentMethod]}</p>
              <Badge variant={ADMIN_PAYMENT_STATUS[order.paymentStatus].tone}>
                {ADMIN_PAYMENT_STATUS[order.paymentStatus].label}
              </Badge>
            </DetailPanel>
            <DetailPanel title="Timeline">
              <ol className="flex flex-col gap-3 border-l-2 border-line pl-4">
                {order.events.map((event, index) => (
                  <li key={index} className="flex flex-col text-sm">
                    <span className="font-medium text-ink-900">{event.label}</span>
                    <span className="text-ink-600">{formatDateTime(event.at)}</span>
                  </li>
                ))}
              </ol>
            </DetailPanel>
          </>
        }
      >
        <section aria-labelledby="items" className="rounded-lg bg-white p-4 shadow-card sm:p-5">
          <h2 id="items" className="text-h3 text-ink-900">
            Items
          </h2>
          <ul className="mt-3 flex flex-col divide-y divide-line">
            {order.items.map((item) => (
              <li key={item.key} className="flex items-start justify-between gap-4 py-3">
                <span className="min-w-0">
                  <span className="block font-medium text-ink-900">{item.productName}</span>
                  <span className="text-sm text-ink-600">
                    {item.variantName} × {item.quantity}
                  </span>
                </span>
                <span className="text-right tabular-nums">{formatKES(item.lineTotalMinor)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-2 flex flex-col gap-1 border-t border-line pt-3 text-sm">
            {[
              ["Subtotal", order.subtotalMinor],
              ["Delivery", order.deliveryFeeMinor],
            ].map(([label, amount]) => (
              <div key={label} className="flex justify-between gap-4">
                <dt className="text-ink-600">{label}</dt>
                <dd className="tabular-nums">{formatKES(Number(amount))}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 text-base font-bold">
              <dt>Total</dt>
              <dd className="tabular-nums">{formatKES(order.totalMinor)}</dd>
            </div>
          </dl>
        </section>
      </DetailLayout>
      <ConfirmDialog
        open={dialog === "payment"}
        onOpenChange={(open) => setDialog(open ? "payment" : null)}
        title={`Record payment for ${order.orderNumber}?`}
        description={`${formatKES(order.totalMinor)} received by ${ADMIN_PAYMENT_METHOD[order.paymentMethod].toLowerCase()}. A receipt will be issued.`}
        confirmLabel="Record payment"
        onConfirm={demoAction("Payment recorded (demo)")}
      />
      <ConfirmDialog
        open={dialog === "cancel"}
        onOpenChange={(open) => setDialog(open ? "cancel" : null)}
        title={`Cancel ${order.orderNumber}?`}
        description="Reserved stock goes back on sale. The customer is told by SMS or email."
        confirmLabel="Cancel order"
        destructive
        reason={{ label: "Reason", hint: "Kept in the order history and the audit log." }}
        onConfirm={demoAction("Order cancelled (demo)")}
      />
    </>
  );
}

// ---------------------------------------------------------------------------
// Form
// ---------------------------------------------------------------------------

const INITIAL_PRODUCT = {
  name: "Kienyeji layers (point of lay)",
  description: "Vaccinated improved Kienyeji hens, 18–20 weeks, ready to lay.",
  price: "1,200",
  seoTitle: "Kienyeji layers for sale in Nairobi",
};

function FormTemplate() {
  const [saved, setSaved] = useState(INITIAL_PRODUCT);
  const [values, setValues] = useState(INITIAL_PRODUCT);
  const [saving, setSaving] = useState(false);
  const dirty = (Object.keys(values) as (keyof typeof values)[]).some(
    (key) => values[key] !== saved[key],
  );
  const field = (key: keyof typeof values) => ({
    name: key,
    value: values[key],
    onChange: (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [key]: event.target.value })),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setTimeout(() => {
      setSaved(values);
      setSaving(false);
      notifySuccess("Product saved (demo)");
    }, 600);
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <UnsavedChangesGuard when={dirty} />
      <AdminPageHeader
        title="Edit product"
        description="A form template: sections, a sticky save bar, and a guard on leaving."
      />
      <FormSection title="Basics" description="What customers see first on the product page.">
        <TextField label="Product name" {...field("name")} />
        <TextAreaField label="Description" {...field("description")} />
      </FormSection>
      <FormSection title="Price" description="In whole shillings, per unit.">
        <TextField label="Price (KSh)" inputMode="numeric" {...field("price")} />
      </FormSection>
      <FormSection
        title="Search and sharing"
        description="How the product appears on Google and in WhatsApp links."
      >
        <TextField label="Search title" hint="Up to 60 characters." {...field("seoTitle")} />
      </FormSection>
      <SaveBar dirty={dirty} saving={saving} onDiscard={() => setValues(saved)} />
    </form>
  );
}

// ---------------------------------------------------------------------------

export default function AdminUiKitRoute() {
  const [params] = useSearchParams();
  const orders = useSampleOrders();
  const template: TemplateId =
    TEMPLATES.find((candidate) => candidate.id === params.get("template"))?.id ?? "dashboard";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 rounded-lg border border-dashed border-gold-500 bg-gold-100 px-4 py-3 text-sm text-gold-800">
        <p>
          <strong>Development only.</strong> The admin UI kit on SAMPLE data, for reviewing each
          template. Nothing here is saved.
        </p>
        <nav aria-label="Templates">
          <ul className="flex flex-wrap gap-2">
            {TEMPLATES.map(({ id, label }) => (
              <li key={id}>
                <Link
                  to={`?template=${id}`}
                  aria-current={template === id ? "page" : undefined}
                  className={cn(
                    "inline-flex min-h-9 items-center rounded-full px-3.5 font-semibold focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    template === id
                      ? "bg-forest-900 text-white"
                      : "bg-white text-forest-900 hover:bg-forest-50",
                  )}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      {template === "dashboard" ? <DashboardTemplate orders={orders} /> : null}
      {template === "list" ? <ListTemplate orders={orders} /> : null}
      {template === "detail" ? <DetailTemplate orders={orders} /> : null}
      {template === "form" ? <FormTemplate /> : null}
    </div>
  );
}
