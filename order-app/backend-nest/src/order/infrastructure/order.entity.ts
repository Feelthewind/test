import { EntitySchema } from "@mikro-orm/core";
import { Order } from "../domain/order.js";

export const OrderSchema = new EntitySchema<Order>({
  class: Order,
  tableName: "orders",
  properties: {
    id: { type: "string", primary: true },
    userId: { type: "string" },
    items: { type: "json" },
    totalAmount: { type: "number", columnType: "integer" },
    discount: { type: "number", columnType: "integer" },
    finalAmount: { type: "number", columnType: "integer" },
    status: { type: "string" },
    createdAt: { type: "Date" },
    couponCode: { type: "string", nullable: true },
  },
});
