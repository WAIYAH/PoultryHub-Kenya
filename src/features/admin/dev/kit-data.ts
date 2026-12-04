import { addDays, rangeBounds, rangeDays, type DayRange } from "@/domain/date-ranges";
import { formatDate } from "@/domain/dates";
import type {
  FulfilmentMethod,
  OrderPaymentStatus,
  OrderStatus,
  PaymentMethod,
} from "@/types/domain";

// SAMPLE data for the UI kit review page only (P2C-07). The page judges layouts, so it makes its
// own small, deterministic orders instead of reaching into the mock services; the real admin
// pages read the admin services (ADR-016), and the real metrics (DATABASE.md §15) are built and
// tested in C4 (P2C-20). Never import this outside the UI kit route.

export interface KitOrder {
  orderNumber: string;
  placedAt: string;
  customer: { name: string; phone: string };
  status: OrderStatus;
  paymentStatus: OrderPaymentStatus;
  paymentMethod: PaymentMethod;
  fulfilmentMethod: FulfilmentMethod;
  items: {
    key: string;
    productName: string;
    variantName: string;
    quantity: number;
    lineTotalMinor: number;
  }[];
  subtotalMinor: number;
  deliveryFeeMinor: number;
  totalMinor: number;
  delivery: { addressLine: string; town: string } | null;
  events: { label: string; at: string }[];
  needsReview: boolean;
}

const NAMES = [
  "Wanjiru Kamau",
  "Otieno Ochieng",
  "Akinyi Atieno",
  "Kiprono Langat",
  "Njeri Mwangi",
  "Mutua Musyoka",
  "Chebet Koech",
  "Wekesa Barasa",
  "Amina Hassan",
  "Kamau Njoroge",
  "Achieng Odhiambo",
  "Mwende Kioko",
  "Baraka Farm Supplies Ltd",
  "Faith Wairimu",
];

const PRODUCTS: readonly [name: string, variant: string, unitMinor: number][] = [
  ["Kienyeji layers (point of lay)", "Per bird", 120_000],
  ["Day-old broiler chicks", "Box of 50", 450_000],
  ["Fresh eggs", "Tray of 30", 48_000],
  ["Layers mash", "70 kg bag", 360_000],
  ["Broiler starter crumbs", "50 kg bag", 320_000],
  ["Chick feeder", "Each", 45_000],
  ["Poultry drinker", "5 litres", 55_000],
  ["Paper egg trays", "Pack of 100", 150_000],
];

const TOWNS = ["Kiambu", "Ruiru", "Thika", "Juja", "Limuru", "Nairobi"];
const METHODS: readonly PaymentMethod[] = [
  "mpesa_stk",
  "mpesa_stk",
  "mpesa_stk",
  "mpesa_paybill",
  "pay_on_delivery",
  "pay_on_collection",
];

/** mulberry32: deterministic, so the same page shows the same orders. */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function statusFor(ageDays: number, roll: number): OrderStatus {
  if (roll < 0.06) return "cancelled";
  if (ageDays > 4) return "completed";
  if (ageDays > 2) return roll < 0.5 ? "completed" : "dispatched";
  if (ageDays > 1) return roll < 0.4 ? "processing" : "confirmed";
  return roll < 0.45 ? "pending" : "confirmed";
}

function paymentFor(status: OrderStatus, method: PaymentMethod, roll: number): OrderPaymentStatus {
  if (status === "cancelled") return roll < 0.5 ? "refunded" : "unpaid";
  if (status === "pending") return method === "mpesa_stk" ? "pending" : "unpaid";
  const paysLater = method === "pay_on_delivery" || method === "pay_on_collection";
  if (paysLater && status !== "completed") return "unpaid";
  return "paid";
}

/** About `count` orders over the last 120 days, newest first. */
export function sampleOrders(now: Date, count = 600): KitOrder[] {
  const random = seeded(20_261_204);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;

  return Array.from({ length: count }, (_, index) => {
    // Jitter smaller than the spacing, so order numbers follow the time they were placed.
    const ageDays = (index / count) * 120 + random() * 0.15;
    const placedAt = new Date(now.getTime() - ageDays * 86_400_000).toISOString();
    const lines = 1 + Math.floor(random() * 3);
    const items = Array.from({ length: lines }, (_, line) => {
      const [productName, variantName, unitMinor] = pick(PRODUCTS);
      const quantity = 1 + Math.floor(random() * 6);
      return {
        key: `${line}-${productName}`,
        productName,
        variantName,
        quantity,
        lineTotalMinor: unitMinor * quantity,
      };
    });
    const fulfilmentMethod: FulfilmentMethod = random() < 0.7 ? "delivery" : "collection";
    const method = pick(METHODS);
    const paymentMethod: PaymentMethod =
      method === "pay_on_delivery" && fulfilmentMethod === "collection"
        ? "pay_on_collection"
        : method === "pay_on_collection" && fulfilmentMethod === "delivery"
          ? "pay_on_delivery"
          : method;
    const status = statusFor(ageDays, random());
    const subtotalMinor = items.reduce((sum, item) => sum + item.lineTotalMinor, 0);
    const deliveryFeeMinor = fulfilmentMethod === "delivery" ? 25_000 : 0;
    return {
      orderNumber: `PH${String(20_000 + count - index).padStart(6, "0")}`,
      placedAt,
      customer: {
        name: pick(NAMES),
        phone: `+2547${String(Math.floor(random() * 100_000_000)).padStart(8, "0")}`,
      },
      status,
      paymentStatus: paymentFor(status, paymentMethod, random()),
      paymentMethod,
      fulfilmentMethod,
      items,
      subtotalMinor,
      deliveryFeeMinor,
      totalMinor: subtotalMinor + deliveryFeeMinor,
      delivery:
        fulfilmentMethod === "delivery"
          ? {
              addressLine: `Plot ${1 + Math.floor(random() * 400)}, near the market`,
              town: pick(TOWNS),
            }
          : null,
      events: [{ label: "Order placed", at: placedAt }],
      needsReview: status === "cancelled" && random() < 0.1,
    };
  });
}

// ---------------------------------------------------------------------------

const PAID = new Set<OrderPaymentStatus>(["paid", "partially_refunded"]);

export interface KitSummary {
  revenueMinor: number;
  orders: number;
  averageMinor: number;
  daily: { day: string; revenueMinor: number; orders: number }[];
  bestSellers: { label: string; value: number }[];
}

/** "4 Dec" for an EAT day key. */
export function dayLabel(day: string): string {
  return formatDate(`${day}T09:00:00Z`).split(" ").slice(0, 2).join(" ");
}

export function summarize(orders: readonly KitOrder[], range: DayRange): KitSummary {
  const { start, end } = rangeBounds(range);
  const from = Date.parse(start);
  const to = Date.parse(end);
  const daily = Array.from({ length: rangeDays(range) }, (_, index) => ({
    day: addDays(range.from, index),
    revenueMinor: 0,
    orders: 0,
  }));
  const sold = new Map<string, number>();
  let revenueMinor = 0;
  let paidOrders = 0;
  let count = 0;

  for (const order of orders) {
    const at = Date.parse(order.placedAt);
    if (at < from || at >= to) continue;
    count += 1;
    const bucket = daily[Math.floor((at - from) / 86_400_000)];
    if (bucket) bucket.orders += 1;
    if (PAID.has(order.paymentStatus)) {
      revenueMinor += order.totalMinor;
      paidOrders += 1;
      if (bucket) bucket.revenueMinor += order.totalMinor;
    }
    if (order.status !== "cancelled") {
      for (const item of order.items) {
        sold.set(item.productName, (sold.get(item.productName) ?? 0) + item.quantity);
      }
    }
  }

  return {
    revenueMinor,
    orders: count,
    averageMinor: paidOrders === 0 ? 0 : Math.round(revenueMinor / paidOrders / 100) * 100,
    daily,
    bestSellers: [...sold.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6),
  };
}
