import type { StatusTone } from "@/domain/order-status";
import type {
  FulfilmentMethod,
  OrderPaymentStatus,
  OrderStatus,
  PaymentMethod,
} from "@/types/domain";

// Short, operational labels for the team. Customers see friendlier wording from
// src/domain/order-status.ts ("Being prepared"); staff scanning a list need the state itself.

export const ADMIN_ORDER_STATUS: Record<OrderStatus, { label: string; tone: StatusTone }> = {
  pending: { label: "Pending", tone: "warning" },
  confirmed: { label: "Confirmed", tone: "info" },
  processing: { label: "Processing", tone: "info" },
  ready_for_collection: { label: "Ready for pick-up", tone: "success" },
  dispatched: { label: "Dispatched", tone: "info" },
  completed: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
};

export const ADMIN_PAYMENT_STATUS: Record<OrderPaymentStatus, { label: string; tone: StatusTone }> =
  {
    unpaid: { label: "Unpaid", tone: "neutral" },
    pending: { label: "Paying", tone: "warning" },
    paid: { label: "Paid", tone: "success" },
    partially_refunded: { label: "Part refunded", tone: "info" },
    refunded: { label: "Refunded", tone: "info" },
  };

export const ADMIN_PAYMENT_METHOD: Record<PaymentMethod, string> = {
  mpesa_stk: "M-Pesa prompt",
  mpesa_paybill: "M-Pesa Paybill",
  pay_on_delivery: "Pay on delivery",
  pay_on_collection: "Pay at pick-up",
};

export const ADMIN_FULFILMENT: Record<FulfilmentMethod, string> = {
  delivery: "Delivery",
  collection: "Pick-up",
};
