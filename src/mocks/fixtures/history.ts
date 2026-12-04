// SAMPLE DATA: about six months of invented trading, so the admin dashboard's lists, charts and
// reports have a realistic shape (P2C-03). Nothing here is real: names are common Kenyan names
// with sample phone numbers (+254 700 0xx xxx, as in the other fixtures) and example.com emails.
//
// The history is generated, never stored: `generateHistory(endsAt)` is deterministic, so the
// same end time always gives the same orders, numbers and stock ledger. Each calendar day has its
// own random seed, so the trading on a given date looks the same whatever the end time. Only the
// admin mock services import this file (R16).
//
// Rules it keeps, so the admin screens can trust it like the real database:
// - Orders follow DATABASE.md §5: every status, payment and event is on a timeline, and anything
//   after `endsAt` hasn't happened yet (so recent orders are pending, confirmed or on the way).
// - Stock is simulated forward, day by day (DATABASE.md §4.3): orders only take stock that was
//   there, cancellations release it, losses never go below zero, and one last movement brings each
//   variant to its catalogue stock, so for every variant, stock = Σ delta.
import { percentageDiscountMinor, fixedDiscountMinor, deliveryFeeMinor } from "@/domain/pricing";
import { clampQuantity } from "@/domain/units";
import type {
  AnalyticsEvent,
  FunnelCount,
  InventoryMovement,
  InventoryReason,
} from "@/types/admin";
import type {
  DeliveryArea,
  OrderEvent,
  OrderPaymentStatus,
  OrderStatus,
  PaymentMethod,
  ProductVariant,
} from "@/types/domain";

import type { FixtureOrder, FixturePayment, FixtureRefund, OrderChannel } from "./accounts";
import { products, type FixtureProduct } from "./catalog";
import { deliveryAreas, deliveryZones, pickupLocations } from "./delivery";
import { promotions } from "./promotions";

export const HISTORY_DAYS = 182;
/** History orders are numbered from PH010001, clear of the example (PH001001…) and demo orders. */
export const HISTORY_FIRST_ORDER_SEQ = 10_001;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const EAT_OFFSET = 3 * HOUR;
const HOLD_MS = 30 * MINUTE; // BR-09 default stock hold for unpaid M-Pesa orders

/** Monday to Saturday (0 = Sunday): the farm doesn't prepare or deliver on Sundays. */
const WORKING_WEEKDAYS = [1, 2, 3, 4, 5, 6];
/** Each zone's delivery days, matching its `schedule` text in the delivery fixtures. */
const DELIVERY_WEEKDAYS: Record<string, number[]> = {
  "zone-thika-road": WORKING_WEEKDAYS, // Monday to Saturday
  "zone-nairobi": [2, 4, 6], // Tuesdays, Thursdays and Saturdays
  "zone-south-east": [6], // Saturdays
};

export interface HistoryCustomer {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  /** A registered account (`usr-hist-…`), or null for a guest. */
  accountId: string | null;
  isBusiness: boolean;
  homeAreaId: string;
}

export interface GeneratedHistory {
  /** Oldest first. */
  orders: FixtureOrder[];
  /** Oldest first; the ledger for every tracked variant. */
  movements: InventoryMovement[];
  funnel: FunnelCount[];
  customers: HistoryCustomer[];
}

// ---------------------------------------------------------------------------
// Deterministic randomness
// ---------------------------------------------------------------------------

type Random = () => number;

/** mulberry32: small, fast and good enough for sample data. */
function seeded(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function hash(text: string): number {
  let h = 2_166_136_261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16_777_619);
  }
  return h >>> 0;
}

const between = (random: Random, min: number, max: number) =>
  min + Math.floor(random() * (max - min + 1));

function pick<T>(random: Random, items: readonly T[]): T {
  const item = items[Math.floor(random() * items.length)];
  if (item === undefined) throw new RangeError("pick() needs at least one item");
  return item;
}

function weighted<T>(random: Random, items: readonly (readonly [T, number])[]): T {
  const total = items.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = random() * total;
  for (const [item, weight] of items) {
    roll -= weight;
    if (roll < 0) return item;
  }
  const last = items.at(-1);
  if (!last) throw new RangeError("weighted() needs at least one item");
  return last[0];
}

// ---------------------------------------------------------------------------
// Calendar (East Africa Time, UTC+3 all year)
// ---------------------------------------------------------------------------

/** EAT calendar day of a timestamp, as a UTC-midnight number for day arithmetic. */
function eatDayStart(ms: number): number {
  const local = ms + EAT_OFFSET;
  return local - (local % DAY);
}

const dayKey = (dayStart: number) => new Date(dayStart).toISOString().slice(0, 10);
/** A local EAT time on a day, as a real (UTC) timestamp. */
const atLocal = (dayStart: number, minutes: number) => dayStart + minutes * MINUTE - EAT_OFFSET;
const iso = (ms: number) => new Date(ms).toISOString();

/** Busier on Saturdays, quieter on Sundays, a little higher in December and over Easter. */
function dayDemand(dayStart: number, progress: number): number {
  const date = new Date(dayStart);
  const weekday = date.getUTCDay();
  const month = date.getUTCMonth();
  const weekly = weekday === 6 ? 1.4 : weekday === 0 ? 0.75 : 1;
  const seasonal = month === 11 ? 1.25 : month === 3 ? 1.1 : 1;
  const growth = 6 + progress * 5; // the shop grows from ~6 to ~11 orders a day
  return growth * weekly * seasonal;
}

/** Minutes after midnight: most orders come in the morning and early evening. */
function orderMinute(random: Random): number {
  const hour = weighted(random, [
    [6, 2],
    [7, 5],
    [8, 9],
    [9, 9],
    [10, 8],
    [11, 6],
    [12, 5],
    [13, 5],
    [14, 4],
    [15, 4],
    [16, 5],
    [17, 7],
    [18, 8],
    [19, 7],
    [20, 4],
  ] as const);
  return hour * 60 + between(random, 0, 59);
}

// ---------------------------------------------------------------------------
// Customers
// ---------------------------------------------------------------------------

const FIRST_NAMES = [
  "Wanjiru",
  "Kamau",
  "Achieng",
  "Otieno",
  "Njeri",
  "Mwangi",
  "Wambui",
  "Kiprono",
  "Chebet",
  "Mutua",
  "Mueni",
  "Nduta",
  "Odhiambo",
  "Atieno",
  "Kariuki",
  "Wairimu",
  "Njoroge",
  "Akinyi",
  "Kibet",
  "Muthoni",
  "Omondi",
  "Nyambura",
  "Wekesa",
  "Nafula",
  "Barasa",
  "Auma",
  "Gitau",
  "Wanjiku",
  "Koech",
  "Ochieng",
  "Mwende",
  "Musyoka",
  "Kanini",
  "Waweru",
  "Nyokabi",
  "Juma",
  "Halima",
  "Amina",
  "Hassan",
  "Grace",
  "Peter",
  "Mary",
  "John",
  "Faith",
  "Brian",
  "Mercy",
  "Kevin",
  "Esther",
  "Dennis",
  "Lucy",
  "James",
  "Ann",
  "David",
  "Ruth",
  "Joseph",
  "Sharon",
] as const;

const LAST_NAMES = [
  "Kamau",
  "Otieno",
  "Mwangi",
  "Wanjiku",
  "Odhiambo",
  "Kariuki",
  "Njoroge",
  "Kiprotich",
  "Mutua",
  "Wafula",
  "Omondi",
  "Chege",
  "Ndungu",
  "Macharia",
  "Onyango",
  "Kimani",
  "Owino",
  "Githinji",
  "Muriuki",
  "Kilonzo",
  "Rotich",
  "Achieng",
  "Nyaga",
  "Wekesa",
  "Gathoni",
  "Mbugua",
] as const;

const BUSINESSES = [
  "Kahawa Sample Hotel",
  "Ruiru Sample Mini-Mart",
  "Juja Sample Café",
  "Thika Sample Butchery",
  "Roysambu Sample Kiosk",
  "Kasarani Sample Bakery",
  "Westlands Sample Restaurant",
  "Syokimau Sample Grocers",
  "Kitengela Sample Shop",
  "Kiambu Sample Canteen",
] as const;

const CUSTOMER_COUNT = 320;

/** Delivery areas, weighted towards the Thika Road corridor near the farm. */
function areaWeights(): (readonly [DeliveryArea, number])[] {
  return deliveryAreas.map((area) => [area, area.zoneId === "zone-thika-road" ? 3 : 1] as const);
}

function createCustomers(): HistoryCustomer[] {
  const random = seeded(hash("customers"));
  const areas = areaWeights();
  const customers: HistoryCustomer[] = BUSINESSES.map((name, index) => ({
    id: `cus-hist-b${String(index + 1).padStart(2, "0")}`,
    name,
    phone: `+25470002${String(index).padStart(4, "0")}`,
    email: `orders.${index + 1}@example.com`,
    accountId: `usr-hist-b${String(index + 1).padStart(2, "0")}`,
    isBusiness: true,
    homeAreaId: weighted(random, areas).id,
  }));
  for (let index = 0; index < CUSTOMER_COUNT; index += 1) {
    const first = pick(random, FIRST_NAMES);
    const last = pick(random, LAST_NAMES);
    const number = String(index + 1).padStart(3, "0");
    const hasAccount = random() < 0.25;
    customers.push({
      id: `cus-hist-${number}`,
      name: `${first} ${last}`,
      phone: `+25470001${String(index).padStart(4, "0")}`,
      email:
        hasAccount || random() < 0.35
          ? `${first.toLowerCase()}.${last.toLowerCase()}${number}@example.com`
          : null,
      accountId: hasAccount ? `usr-hist-${number}` : null,
      isBusiness: false,
      homeAreaId: weighted(random, areas).id,
    });
  }
  return customers;
}

// ---------------------------------------------------------------------------
// Demand: what people buy, and how much
// ---------------------------------------------------------------------------

interface Demand {
  variantId: string;
  weight: number;
  /** Typical quantity before the variant's minimum and step are applied. */
  quantity: (random: Random) => number;
}

const HOUSEHOLD_DEMAND: Demand[] = [
  {
    variantId: "var-eggs-tray-large",
    weight: 30,
    quantity: (r) =>
      weighted(r, [
        [1, 6],
        [2, 3],
        [3, 1],
      ]),
  },
  { variantId: "var-eggs-tray-medium", weight: 10, quantity: (r) => between(r, 1, 2) },
  { variantId: "var-kienyeji-eggs-30", weight: 6, quantity: (r) => between(r, 1, 2) },
  { variantId: "var-kienyeji-eggs-15", weight: 5, quantity: () => 1 },
  { variantId: "var-chicks-kienyeji", weight: 4, quantity: (r) => pick(r, [50, 50, 100, 150]) },
  { variantId: "var-chicks-broiler", weight: 3, quantity: (r) => pick(r, [50, 100, 100, 200]) },
  { variantId: "var-chicks-layer", weight: 2, quantity: (r) => pick(r, [100, 100, 200]) },
  { variantId: "var-broiler-1520", weight: 4, quantity: (r) => between(r, 1, 3) },
  { variantId: "var-broiler-2kg", weight: 5, quantity: (r) => between(r, 1, 4) },
  { variantId: "var-broiler-2530", weight: 2, quantity: (r) => between(r, 1, 2) },
  { variantId: "var-kienyeji-cockerel", weight: 3, quantity: (r) => between(r, 1, 2) },
  { variantId: "var-pullets", weight: 2, quantity: (r) => pick(r, [10, 15, 20, 30]) },
  { variantId: "var-spent-layers", weight: 1, quantity: (r) => pick(r, [5, 5, 10]) },
  { variantId: "var-layers-70", weight: 6, quantity: (r) => between(r, 1, 2) },
  { variantId: "var-layers-10", weight: 6, quantity: (r) => between(r, 1, 3) },
  { variantId: "var-chick-mash-70", weight: 2, quantity: () => 1 },
  { variantId: "var-chick-mash-10", weight: 3, quantity: (r) => between(r, 1, 2) },
  { variantId: "var-growers-70", weight: 2, quantity: () => 1 },
  { variantId: "var-broiler-starter-50", weight: 2, quantity: () => 1 },
  { variantId: "var-chick-feeder", weight: 2, quantity: (r) => between(r, 1, 4) },
  { variantId: "var-drinker-4", weight: 2, quantity: (r) => between(r, 1, 3) },
  { variantId: "var-drinker-10", weight: 1, quantity: (r) => between(r, 1, 2) },
  { variantId: "var-hanging-feeder", weight: 1, quantity: () => 1 },
  { variantId: "var-egg-trays-100", weight: 1, quantity: () => 1 },
  { variantId: "var-manure-50", weight: 1, quantity: (r) => pick(r, [2, 4, 6]) },
];

const BUSINESS_DEMAND: Demand[] = [
  { variantId: "var-eggs-bulk-tray", weight: 8, quantity: (r) => pick(r, [10, 15, 20, 30, 40]) },
  { variantId: "var-egg-trays-100", weight: 1, quantity: (r) => between(r, 1, 3) },
];

interface VariantRef {
  product: FixtureProduct;
  variant: ProductVariant;
}

function variantIndex(): Map<string, VariantRef> {
  const index = new Map<string, VariantRef>();
  for (const product of products) {
    if (product.purchaseMode !== "cart") continue;
    for (const variant of product.variants) index.set(variant.id, { product, variant });
  }
  return index;
}

// ---------------------------------------------------------------------------
// Stock simulation
// ---------------------------------------------------------------------------

/** Rough units sold per day, to size the opening stock before the simulation has its own data. */
function expectedDailyUnits(demand: Demand, ordersPerDay: number, group: Demand[]): number {
  const sample = seeded(hash(demand.variantId));
  let units = 0;
  for (let i = 0; i < 20; i += 1) units += demand.quantity(sample);
  const totalWeight = group.reduce((sum, d) => sum + d.weight, 0);
  return (ordersPerDay * 1.4 * demand.weight * (units / 20)) / totalWeight;
}

interface StockLine {
  ref: VariantRef;
  balance: number;
  /** Units sold per day, smoothed, to size restocks. */
  dailyRate: number;
}

const LOSS_RULES: Partial<
  Record<string, { reason: InventoryReason; chance: number; max: number; note: string }>
> = {
  chick: { reason: "mortality", chance: 0.2, max: 4, note: "Sample: losses in the brooder" },
  bird: { reason: "mortality", chance: 0.12, max: 2, note: "Sample: found dead in the pen" },
  tray: { reason: "damage", chance: 0.12, max: 1, note: "Sample: cracked trays" },
  bag: { reason: "damage", chance: 0.02, max: 1, note: "Sample: torn bag" },
};

class Ledger {
  readonly movements: InventoryMovement[] = [];
  private sequence = 0;

  record(
    line: StockLine,
    delta: number,
    reason: InventoryReason,
    at: number,
    extra: { orderNumber?: string; note?: string; actorId?: string | null } = {},
  ): void {
    if (delta === 0) return;
    line.balance += delta;
    if (line.balance < 0) throw new RangeError(`Stock below zero for ${line.ref.variant.id}`);
    this.sequence += 1;
    this.movements.push({
      id: `mov-hist-${this.sequence}`,
      variantId: line.ref.variant.id,
      delta,
      reason,
      balanceAfter: line.balance,
      orderNumber: extra.orderNumber ?? null,
      note: extra.note ?? null,
      actorId: extra.actorId === undefined ? "usr-demo-staff" : extra.actorId,
      createdAt: iso(at),
    });
  }
}

// ---------------------------------------------------------------------------
// Orders
// ---------------------------------------------------------------------------

interface Draft {
  placedAt: number;
  customer: HistoryCustomer;
  channel: OrderChannel;
  method: PaymentMethod;
  delivery: DeliveryArea | null;
  pickupId: string | null;
  lines: { ref: VariantRef; quantity: number }[];
  promoCode: string | null;
  random: Random;
}

type Outcome = "paid" | "unpaid_timeout" | "customer_cancelled" | "never_paid";

interface Timeline {
  events: OrderEvent[];
  payments: FixturePayment[];
  refunds: FixtureRefund[];
  /** When stock goes back on sale, for cancelled orders. */
  releasedAt: number | null;
}

function receiptCode(random: Random): string {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  let code = "SAMPLE";
  for (let i = 0; i < 4; i += 1) code += letters[Math.floor(random() * letters.length)] ?? "X";
  return code;
}

function chooseMethod(random: Random, channel: OrderChannel, collection: boolean): PaymentMethod {
  if (channel === "walk_in")
    return weighted(random, [
      ["pay_on_collection", 3],
      ["mpesa_paybill", 1],
    ]);
  const later: PaymentMethod = collection ? "pay_on_collection" : "pay_on_delivery";
  return weighted(random, [
    ["mpesa_stk", channel === "web" ? 62 : 20],
    ["mpesa_paybill", channel === "web" ? 10 : 35],
    [later, channel === "web" ? 28 : 45],
  ]);
}

/** Next working morning after `ms` (Monday to Saturday), at 07:30–09:00 EAT. */
function nextMorning(random: Random, ms: number): number {
  let day = eatDayStart(ms) + DAY;
  if (new Date(day).getUTCDay() === 0) day += DAY;
  return atLocal(day, between(random, 450, 540));
}

/** Everything that would happen to the order, whether or not it has happened by `endsAt`. */
function buildTimeline(draft: Draft, number: string, totalMinor: number): Timeline {
  const { random, placedAt, method } = draft;
  const events: OrderEvent[] = [{ type: "placed", label: "Order placed", at: iso(placedAt) }];
  const payments: FixturePayment[] = [];
  const refunds: FixtureRefund[] = [];
  const at = (ms: number) => iso(ms);
  let paymentCount = 0;
  const payment = (
    status: FixturePayment["status"],
    ms: number,
    message: string,
  ): FixturePayment => {
    paymentCount += 1;
    const succeeded = status === "succeeded";
    return {
      id: `pay-hist-${number}-${paymentCount}`,
      status,
      method,
      amountMinor: totalMinor,
      phone: method === "mpesa_stk" || method === "mpesa_paybill" ? draft.customer.phone : null,
      receipt:
        succeeded && method !== "pay_on_delivery" && method !== "pay_on_collection"
          ? receiptCode(random)
          : null,
      resultMessage: message,
      at: at(ms),
    };
  };

  let outcome: Outcome = "paid";
  if (random() < 0.02) outcome = "customer_cancelled";
  else if (method === "mpesa_stk" && random() < 0.06) outcome = "unpaid_timeout";
  else if (method === "mpesa_paybill" && random() < 0.03) outcome = "never_paid";

  // 1. Payment or confirmation
  let confirmedAt: number;
  if (outcome === "customer_cancelled") {
    const cancelledAt = placedAt + between(random, 5, 50) * MINUTE;
    events.push({ type: "status_changed", label: "Cancelled by customer", at: at(cancelledAt) });
    return { events, payments, refunds, releasedAt: cancelledAt };
  }
  if (method === "mpesa_stk") {
    const firstTry = placedAt + between(random, 1, 3) * MINUTE;
    if (outcome === "unpaid_timeout") {
      payments.push(payment("failed", firstTry, "We couldn't reach your phone."));
      events.push({
        type: "payment_failed",
        label: "M-Pesa prompt not answered",
        at: at(firstTry),
      });
      const cancelledAt = placedAt + HOLD_MS;
      events.push({
        type: "status_changed",
        label: "Cancelled: payment not received",
        message: "The payment window closed, so the items went back on sale.",
        at: at(cancelledAt),
      });
      return { events, payments, refunds, releasedAt: cancelledAt };
    }
    let paidAt = firstTry;
    if (random() < 0.12) {
      payments.push(payment("failed", firstTry, "M-Pesa says the balance isn't enough."));
      events.push({
        type: "payment_failed",
        label: "M-Pesa payment failed: insufficient balance",
        at: at(firstTry),
      });
      paidAt = firstTry + between(random, 4, 15) * MINUTE;
    }
    const paid = payment("succeeded", paidAt, "Payment received. Thank you!");
    payments.push(paid);
    events.push({
      type: "payment_succeeded",
      label: `Payment received: M-Pesa ${paid.receipt ?? ""}`.trim(),
      at: at(paidAt),
    });
    events.push({ type: "status_changed", label: "Payment confirmed", at: at(paidAt) });
    confirmedAt = paidAt;
  } else if (method === "mpesa_paybill") {
    if (outcome === "never_paid") {
      const cancelledAt = placedAt + DAY;
      events.push({
        type: "status_changed",
        label: "Cancelled: payment not received",
        at: at(cancelledAt),
      });
      return { events, payments, refunds, releasedAt: cancelledAt };
    }
    const recordedAt = placedAt + between(random, 20, 240) * MINUTE;
    const paid = payment("succeeded", recordedAt, "Paybill payment checked by staff.");
    payments.push(paid);
    events.push({
      type: "payment_recorded",
      label: `Payment recorded: M-Pesa Paybill ${paid.receipt ?? ""}`.trim(),
      at: at(recordedAt),
    });
    events.push({ type: "status_changed", label: "Payment confirmed", at: at(recordedAt) });
    confirmedAt = recordedAt;
  } else {
    confirmedAt = placedAt + between(random, 15, 180) * MINUTE;
    events.push({ type: "status_changed", label: "Order confirmed", at: at(confirmedAt) });
  }

  // 2. Preparation and hand-over
  const preparedAt = nextMorning(random, confirmedAt);
  events.push({ type: "status_changed", label: "Being prepared", at: at(preparedAt) });
  let completedAt: number;
  if (draft.delivery) {
    // Riders go out on the zone's delivery days only, from 10:00 to 14:00.
    const zoneId = draft.delivery.zoneId;
    const days = DELIVERY_WEEKDAYS[zoneId] ?? WORKING_WEEKDAYS;
    const zone = deliveryZones.find((z) => z.id === zoneId);
    let dispatchDay = eatDayStart(preparedAt) + Math.max(0, (zone?.etaMinDays ?? 1) - 1) * DAY;
    while (!days.includes(new Date(dispatchDay).getUTCDay())) dispatchDay += DAY;
    const dispatchedAt = Math.max(
      preparedAt + 30 * MINUTE,
      atLocal(dispatchDay, between(random, 600, 840)),
    );
    events.push({
      type: "status_changed",
      label: "Out for delivery",
      message: "Rider: Sample Rider",
      at: at(dispatchedAt),
    });
    completedAt = dispatchedAt + between(random, 60, 300) * MINUTE;
    events.push({ type: "status_changed", label: "Delivered", at: at(completedAt) });
  } else {
    const readyAt = preparedAt + between(random, 60, 180) * MINUTE;
    events.push({ type: "status_changed", label: "Ready for pick-up", at: at(readyAt) });
    completedAt = readyAt + between(random, 120, 1_800) * MINUTE;
    events.push({ type: "status_changed", label: "Picked up", at: at(completedAt) });
  }

  // 3. Pay-later orders are paid at the door or the gate.
  if (method === "pay_on_delivery" || method === "pay_on_collection") {
    payments.push(payment("succeeded", completedAt, "Paid on hand-over; recorded by staff."));
    events.push({
      type: "payment_recorded",
      label: "Payment recorded on hand-over",
      at: at(completedAt),
    });
  }

  // 4. A few deliveries get a partial refund (cracked eggs, a missing item).
  if (draft.delivery && random() < 0.015) {
    const line = draft.lines[0];
    if (line) {
      const refundedAt = completedAt + between(random, 2, 48) * HOUR;
      const amountMinor = Math.min(line.ref.variant.priceMinor, totalMinor);
      refunds.push({
        id: `rfd-hist-${number}`,
        amountMinor,
        method: "mpesa",
        status: "completed",
        reason: "Sample: damaged on delivery",
        at: at(refundedAt),
      });
      events.push({ type: "refund_recorded", label: "Refund recorded", at: at(refundedAt) });
    }
  }
  return { events, payments, refunds, releasedAt: null };
}

const STATUS_BY_LABEL: Record<string, OrderStatus> = {
  "Payment confirmed": "confirmed",
  "Order confirmed": "confirmed",
  "Being prepared": "processing",
  "Ready for pick-up": "ready_for_collection",
  "Out for delivery": "dispatched",
  Delivered: "completed",
  "Picked up": "completed",
  "Cancelled by customer": "cancelled",
  "Cancelled: payment not received": "cancelled",
};

/** The order as it stands at `endsAt`: later events, payments and refunds are cut off. */
function orderAt(
  draft: Draft,
  number: string,
  timeline: Timeline,
  endsAt: number,
  totals: Totals,
): FixtureOrder {
  const happened = <T extends { at: string }>(items: T[]) =>
    items.filter((item) => Date.parse(item.at) <= endsAt);
  const events = happened(timeline.events);
  const payments = happened(timeline.payments);
  const refunds = happened(timeline.refunds);

  let status: OrderStatus = "pending";
  for (const event of events) {
    if (event.type === "status_changed") status = STATUS_BY_LABEL[event.label] ?? status;
  }
  const paid = payments
    .filter((p) => p.status === "succeeded")
    .reduce((sum, p) => sum + p.amountMinor, 0);
  const refunded = refunds
    .filter((r) => r.status === "completed")
    .reduce((sum, r) => sum + r.amountMinor, 0);
  let paymentStatus: OrderPaymentStatus = "unpaid";
  if (paid > 0) {
    paymentStatus = refunded >= paid ? "refunded" : refunded > 0 ? "partially_refunded" : "paid";
  }

  const unpaidMpesa = draft.method === "mpesa_stk" && status === "pending";
  const zone = draft.delivery
    ? deliveryZones.find((z) => z.id === draft.delivery?.zoneId)
    : undefined;
  return {
    orderNumber: number,
    accessToken: `sample-token-${number}`,
    idempotencyKey: null,
    customerId: draft.customer.accountId,
    customer: {
      name: draft.customer.name,
      phone: draft.customer.phone,
      email: draft.customer.email,
    },
    status,
    paymentStatus,
    paymentMethod: draft.method,
    fulfilmentMethod: draft.delivery ? "delivery" : "collection",
    items: draft.lines.map(({ ref, quantity }) => ({
      variantId: ref.variant.id,
      productSlug: ref.product.slug,
      productName: ref.product.name,
      variantName: ref.variant.name,
      unit: ref.variant.unit,
      unitPriceMinor: ref.variant.priceMinor,
      quantity,
      lineTotalMinor: ref.variant.priceMinor * quantity,
      image: null,
    })),
    subtotalMinor: totals.subtotalMinor,
    discountMinor: totals.discountMinor,
    deliveryFeeMinor: totals.deliveryFeeMinor,
    totalMinor: totals.totalMinor,
    promoCode: draft.promoCode,
    delivery:
      draft.delivery && zone
        ? {
            areaId: draft.delivery.id,
            county: draft.delivery.county,
            town: draft.delivery.name,
            addressLine: `Sample: ${draft.delivery.name}, house ${between(draft.random, 1, 90)}`,
            directions: null,
            instructions: null,
            zoneName: zone.name,
            etaMinDays: zone.etaMinDays,
            etaMaxDays: zone.etaMaxDays,
          }
        : null,
    pickupLocationId: draft.pickupId,
    note: null,
    placedAt: iso(draft.placedAt),
    reservedUntil: unpaidMpesa ? iso(draft.placedAt + HOLD_MS) : null,
    events,
    payments,
    needsReview: false,
    channel: draft.channel,
    refunds,
  };
}

interface Totals {
  subtotalMinor: number;
  discountMinor: number;
  deliveryFeeMinor: number;
  totalMinor: number;
}

function priceDraft(draft: Draft, placedAt: number): Totals {
  const subtotalMinor = draft.lines.reduce(
    (sum, line) => sum + line.ref.variant.priceMinor * line.quantity,
    0,
  );
  let discountMinor = 0;
  const promo = promotions.find((p) => p.code === draft.promoCode);
  if (
    promo &&
    Date.parse(promo.startsAt) <= placedAt &&
    (promo.endsAt === null || placedAt <= Date.parse(promo.endsAt)) &&
    subtotalMinor >= (promo.minSubtotalMinor ?? 0)
  ) {
    discountMinor =
      promo.discountType === "percentage"
        ? percentageDiscountMinor(subtotalMinor, promo.discountValue, promo.maxDiscountMinor)
        : fixedDiscountMinor(subtotalMinor, promo.discountValue);
  } else {
    draft.promoCode = null;
  }
  const zone = draft.delivery
    ? deliveryZones.find((z) => z.id === draft.delivery?.zoneId)
    : undefined;
  const deliveryFee = zone ? deliveryFeeMinor(zone, subtotalMinor) : 0;
  return {
    subtotalMinor,
    discountMinor,
    deliveryFeeMinor: deliveryFee,
    totalMinor: subtotalMinor - discountMinor + deliveryFee,
  };
}

interface CustomerPools {
  households: (readonly [HistoryCustomer, number])[];
  businesses: HistoryCustomer[];
}

/** One order as the customer asked for it, before stock and delivery-zone rules apply. */
function draftOrder(
  random: Random,
  day: number,
  pools: CustomerPools,
  areasById: Map<string, DeliveryArea>,
  variants: Map<string, VariantRef>,
): Draft {
  const business = random() < 0.08;
  const customer = business ? pick(random, pools.businesses) : weighted(random, pools.households);
  const channel: OrderChannel = business
    ? weighted(random, [
        ["whatsapp", 5],
        ["phone", 3],
        ["web", 2],
      ] as const)
    : weighted(random, [
        ["web", 76],
        ["whatsapp", 12],
        ["phone", 9],
        ["walk_in", 3],
      ] as const);
  const collection = channel === "walk_in" || (!business && random() < 0.3);
  const demand = business ? BUSINESS_DEMAND : HOUSEHOLD_DEMAND;
  const lineCount = business
    ? 1
    : weighted(random, [
        [1, 6],
        [2, 3],
        [3, 1],
      ] as const);
  const lines: Draft["lines"] = [];
  for (let l = 0; l < lineCount; l += 1) {
    const chosen = weighted(
      random,
      demand.map((d) => [d, d.weight] as const),
    );
    const ref = variants.get(chosen.variantId);
    if (!ref || lines.some((line) => line.ref.variant.id === ref.variant.id)) continue;
    lines.push({ ref, quantity: chosen.quantity(random) });
  }
  const farm = pickupLocations[0]?.id ?? "pickup-farm";
  const town = pickupLocations[1]?.id ?? farm;
  const promoCode =
    random() < 0.05
      ? weighted(
          random,
          promotions.map((p) => [p.code, p.code === "BULK500" ? 1 : 2] as const),
        )
      : null;
  return {
    placedAt: atLocal(day, orderMinute(random)),
    customer,
    channel,
    method: "mpesa_stk", // chosen once the fulfilment method is final
    delivery: collection ? null : (areasById.get(customer.homeAreaId) ?? null),
    pickupId: collection
      ? weighted(random, [
          [farm, 7],
          [town, 3],
        ] as const)
      : null,
    lines,
    promoCode,
    random,
  };
}

/** A cancelled M-Pesa order with no successful payment: the BR-21 sample candidate. */
function isLatePaymentCandidate(order: FixtureOrder): boolean {
  return (
    order.status === "cancelled" &&
    order.paymentMethod === "mpesa_stk" &&
    order.payments.every((payment) => payment.status !== "succeeded")
  );
}

/**
 * BR-21: the money arrives after the order was cancelled. As in the public mock (AC-5), it's
 * recorded but never applied silently: the order waits for an admin to reinstate or refund.
 */
function addLatePayment(order: FixtureOrder, draft: Draft, end: number): boolean {
  const at = Date.parse(order.placedAt) + HOLD_MS + 4 * MINUTE;
  if (at >= end) return false;
  const receipt = receiptCode(draft.random);
  order.payments.push({
    id: `pay-hist-${order.orderNumber}-late`,
    status: "succeeded",
    method: "mpesa_stk",
    amountMinor: order.totalMinor,
    phone: draft.customer.phone,
    receipt,
    resultMessage: "Payment received. Thank you!",
    at: iso(at),
  });
  order.paymentStatus = "paid";
  order.needsReview = true;
  order.events.push(
    { type: "payment_succeeded", label: `Payment received: M-Pesa ${receipt}`, at: iso(at) },
    {
      type: "note",
      label: "Payment received after cancellation",
      message: "We'll contact you to either reinstate your order or refund you.",
      at: iso(at),
    },
  );
  return true;
}

// ---------------------------------------------------------------------------
// The generator
// ---------------------------------------------------------------------------

/**
 * About six months of SAMPLE trading up to `endsAt`. Deterministic: the same `endsAt` always
 * gives the same history. Typically ~1,600 orders; generation takes a few tens of milliseconds.
 */
export function generateHistory(endsAt: Date | string): GeneratedHistory {
  const end = typeof endsAt === "string" ? Date.parse(endsAt) : endsAt.getTime();
  if (Number.isNaN(end)) throw new RangeError(`Invalid history end: ${String(endsAt)}`);
  const lastDay = eatDayStart(end);
  const firstDay = lastDay - HISTORY_DAYS * DAY;

  const customers = createCustomers();
  const customerPools: CustomerPools = {
    // A few regulars place most orders, with a long tail of one-off buyers.
    households: customers
      .filter((c) => !c.isBusiness)
      .map((c, i) => [c, 1 / (i + 1) ** 0.7] as const),
    businesses: customers.filter((c) => c.isBusiness),
  };
  const areasById = new Map(deliveryAreas.map((area) => [area.id, area]));
  const variants = variantIndex();

  const ledger = new Ledger();
  const stock = new Map<string, StockLine>();
  const groups = [
    [HOUSEHOLD_DEMAND, 8] as const, // ~92% of ~8.5 orders a day
    [BUSINESS_DEMAND, 0.7] as const,
  ];
  for (const [group, ordersPerDay] of groups) {
    for (const demand of group) {
      const ref = variants.get(demand.variantId);
      if (!ref?.variant.trackInventory || stock.has(demand.variantId)) continue;
      const rate = expectedDailyUnits(demand, ordersPerDay, group);
      stock.set(demand.variantId, { ref, balance: 0, dailyRate: Math.max(rate, 0.5) });
    }
  }
  const opening = atLocal(firstDay, 240); // before the first morning's deliveries
  for (const line of stock.values()) {
    const target = Math.max(
      line.ref.variant.stockQuantity,
      Math.ceil(line.dailyRate * 10),
      line.ref.variant.lowStockThreshold * 3,
    );
    ledger.record(line, target, "initial_stock", opening, { note: "Sample: opening stock count" });
  }

  const orders: FixtureOrder[] = [];
  const funnel: FunnelCount[] = [];
  let sequence = HISTORY_FIRST_ORDER_SEQ;
  let lateSuccessDone = false;

  // Stock changes are applied strictly in time order, so every movement's `balanceAfter` is the
  // running total a ledger view shows: supplier deliveries before trading opens (05:00–05:50),
  // orders from 06:00 to 21:00, losses recorded after closing (21:30–22:00), and cancelled orders'
  // stock released whenever it falls due.
  let releases: {
    at: number;
    orderNumber: string;
    lines: { variantId: string; quantity: number }[];
  }[] = [];
  const releaseDue = (until: number) => {
    const due = releases.filter((release) => release.at <= until).sort((a, b) => a.at - b.at);
    releases = releases.filter((release) => release.at > until);
    for (const release of due) {
      for (const { variantId, quantity } of release.lines) {
        const line = stock.get(variantId);
        if (line) {
          ledger.record(line, quantity, "order_released", release.at, {
            orderNumber: release.orderNumber,
            actorId: null,
          });
        }
      }
    }
  };

  for (let day = firstDay; day <= lastDay; day += DAY) {
    const random = seeded(hash(dayKey(day)));
    const progress = (day - firstDay) / (lastDay - firstDay || 1);
    const daysLeft = (lastDay - day) / DAY;
    const soldToday = new Map<string, number>();

    // Morning deliveries from suppliers top up anything running low. Over the last ten days the
    // target eases towards the catalogue stock, so the final reconciliation stays small.
    const restockAt = atLocal(day, between(random, 300, 350));
    if (restockAt < end) {
      releaseDue(restockAt);
      for (const line of stock.values()) {
        const catalogue = line.ref.variant.stockQuantity;
        const usual = Math.max(
          Math.ceil(line.dailyRate * 7),
          line.ref.variant.lowStockThreshold * 2,
        );
        const target =
          daysLeft <= 10
            ? Math.max(catalogue, Math.ceil(line.dailyRate * daysLeft))
            : Math.max(usual, catalogue);
        const reorderPoint = Math.max(
          line.ref.variant.lowStockThreshold,
          Math.ceil(line.dailyRate * 2),
        );
        if (line.balance <= reorderPoint && target > line.balance) {
          const step = line.ref.variant.unit === "chick" ? 50 : 1;
          const amount = Math.ceil((target - line.balance) / step) * step;
          ledger.record(line, amount, "restock", restockAt, { note: "Sample: supplier delivery" });
        }
      }
    }

    // The day's orders, in time order.
    const count = Math.round(dayDemand(day, progress) * (0.75 + random() * 0.5));
    const drafts: Draft[] = [];
    for (let i = 0; i < count; i += 1) {
      drafts.push(
        draftOrder(seeded(hash(`${dayKey(day)}#${i}`)), day, customerPools, areasById, variants),
      );
    }
    drafts.sort((a, b) => a.placedAt - b.placedAt);

    let webOrders = 0;
    const productsOrdered = new Map<string, number>();
    for (const draft of drafts) {
      if (draft.placedAt >= end) break;
      releaseDue(draft.placedAt);

      // Only what's in stock can be sold (BR-06, BR-08).
      draft.lines = draft.lines.flatMap(({ ref, quantity }) => {
        const line = stock.get(ref.variant.id);
        const allowed = clampQuantity(quantity, {
          min: ref.variant.minOrderQty,
          step: ref.variant.orderStep,
          max: ref.variant.maxOrderQty,
          available: line ? line.balance : null,
        });
        return allowed === null ? [] : [{ ref, quantity: allowed }];
      });
      if (draft.lines.length === 0) continue;

      const zone = draft.delivery
        ? deliveryZones.find((z) => z.id === draft.delivery?.zoneId)
        : undefined;
      const subtotal = draft.lines.reduce(
        (sum, l) => sum + l.ref.variant.priceMinor * l.quantity,
        0,
      );
      if (zone?.minOrderMinor && subtotal < zone.minOrderMinor) {
        draft.delivery = null; // below the zone minimum: the customer collects instead
        draft.pickupId = pickupLocations[0]?.id ?? "pickup-farm";
      }
      draft.method = chooseMethod(draft.random, draft.channel, draft.delivery === null);

      const number = `PH${String(sequence).padStart(6, "0")}`;
      sequence += 1;
      const totals = priceDraft(draft, draft.placedAt);
      const timeline = buildTimeline(draft, number, totals.totalMinor);

      for (const { ref, quantity } of draft.lines) {
        const line = stock.get(ref.variant.id);
        if (!line) continue;
        ledger.record(line, -quantity, "order_reserved", draft.placedAt, {
          orderNumber: number,
          actorId: null,
        });
        soldToday.set(ref.variant.id, (soldToday.get(ref.variant.id) ?? 0) + quantity);
      }
      if (timeline.releasedAt !== null && timeline.releasedAt < end) {
        releases.push({
          at: timeline.releasedAt,
          orderNumber: number,
          lines: draft.lines.map(({ ref, quantity }) => ({ variantId: ref.variant.id, quantity })),
        });
      }

      const order = orderAt(draft, number, timeline, end, totals);
      if (!lateSuccessDone && lastDay - day <= 6 * DAY && isLatePaymentCandidate(order)) {
        lateSuccessDone = addLatePayment(order, draft, end);
      }
      orders.push(order);

      if (draft.channel === "web") {
        webOrders += 1;
        for (const { ref } of draft.lines) {
          productsOrdered.set(ref.product.id, (productsOrdered.get(ref.product.id) ?? 0) + 1);
        }
      }
    }

    // After closing: losses (birds that died, cracked trays), recorded by staff.
    const lossAt = atLocal(day, between(random, 1_290, 1_320));
    if (lossAt < end) {
      releaseDue(lossAt);
      for (const line of stock.values()) {
        const rule = LOSS_RULES[line.ref.variant.unit];
        if (!rule || line.balance === 0 || random() >= rule.chance) continue;
        const lost = Math.min(line.balance, between(random, 1, rule.max));
        ledger.record(line, -lost, rule.reason, lossAt, { note: rule.note });
      }
    }

    // Smooth each variant's daily sales rate for tomorrow's restock decision.
    for (const [variantId, line] of stock) {
      line.dailyRate = line.dailyRate * 0.85 + (soldToday.get(variantId) ?? 0) * 0.15;
    }

    funnel.push(...funnelForDay(dayKey(day), webOrders, productsOrdered, random));
  }

  // Releases still due, then one reconciliation per variant so the ledger ends exactly at the
  // catalogue stock (the stock-take just before the history ends).
  const reconcileAt = end - 1;
  releaseDue(reconcileAt);
  for (const line of stock.values()) {
    const difference = line.ref.variant.stockQuantity - line.balance;
    if (difference > 0) {
      ledger.record(line, difference, "restock", reconcileAt, {
        note: "Sample: supplier delivery",
      });
    } else if (difference < 0) {
      ledger.record(line, difference, "count_correction", reconcileAt, {
        note: "Sample: stock count",
      });
    }
  }

  ledger.movements.sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  return { orders, movements: ledger.movements, funnel, customers };
}

/** Counts-only funnel for one day (ADR-018): views → add to cart → checkout → order placed. */
function funnelForDay(
  day: string,
  webOrders: number,
  productsOrdered: Map<string, number>,
  random: Random,
): FunnelCount[] {
  const checkoutStarts = Math.round(webOrders * (1.4 + random() * 0.5));
  const addToCart = Math.round(checkoutStarts * (2.2 + random() * 0.8));
  const views = Math.round(addToCart * (5 + random() * 3));
  const counts: FunnelCount[] = [
    { day, event: "checkout_start", productId: null, count: checkoutStarts },
    { day, event: "order_placed", productId: null, count: webOrders },
  ];
  // Product-level counts lean towards what sold, with some browsing of everything else.
  const browsed = products.filter((p) => p.purchaseMode === "cart");
  const interest = (id: string) => 1 + (productsOrdered.get(id) ?? 0) * 4;
  const totalInterest = browsed.reduce((sum, p) => sum + interest(p.id), 0);
  for (const event of [
    "product_view",
    "add_to_cart",
  ] as const satisfies readonly AnalyticsEvent[]) {
    const total = event === "product_view" ? views : addToCart;
    for (const product of browsed) {
      const share = interest(product.id) / totalInterest;
      const count = Math.round(total * share * (0.8 + random() * 0.4));
      if (count > 0) counts.push({ day, event, productId: product.id, count });
    }
  }
  return counts;
}
