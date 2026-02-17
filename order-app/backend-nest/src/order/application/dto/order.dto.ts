import { z } from "zod";
import type { Order } from "../../domain/order.js";

export const OrderItemInputSchema = z.object({
  productId: z.string(),
  quantity: z.number().int().positive(),
});

export const PlaceOrderSchema = z.object({
  userId: z.string(),
  items: z.array(OrderItemInputSchema).min(1),
  couponCode: z.string().optional(),
});

export const OrderResponse = z.object({
  id: z.string().uuid(),
  userId: z.string(),
  items: z.array(z.object({
    productId: z.string(),
    name: z.string(),
    price: z.number().int().nonnegative(),
    quantity: z.number().int().positive(),
  })),
  totalAmount: z.number().int().nonnegative(),
  discount: z.number().int().min(0).max(100),
  finalAmount: z.number().int().nonnegative(),
  status: z.enum(["PENDING", "CONFIRMED", "FAILED", "CANCELLED"]),
  createdAt: z.coerce.date(),
});

export function toOrderResponse(o: Order): z.infer<typeof OrderResponse> {
  return {
    id: o.id,
    userId: o.userId,
    items: o.items.map((i) => ({
      productId: i.productId,
      name: i.name,
      price: i.price,
      quantity: i.quantity,
    })),
    totalAmount: o.totalAmount,
    discount: o.discount,
    finalAmount: o.finalAmount,
    status: o.status,
    createdAt: o.createdAt,
  };
}
