import { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
import { z } from "../schema.js";
import { ProductResponse, CreateProductSchema, DecreaseStockSchema } from "../product/product.dto.js";
import { CouponResponse, CreateCouponSchema } from "../coupon/coupon.dto.js";
import { OrderResponse, PlaceOrderSchema } from "../order/order.dto.js";
import { ErrorResponseSchema } from "./schemas/common.schema.js";

export const registry = new OpenAPIRegistry();

// --- Register schemas ---
registry.register("ErrorResponse", ErrorResponseSchema);
registry.register("Product", ProductResponse);
registry.register("Coupon", CouponResponse);
registry.register("Order", OrderResponse);

// --- Product endpoints ---

registry.registerPath({
  method: "post",
  path: "/products",
  summary: "Create a product",
  request: { body: { content: { "application/json": { schema: CreateProductSchema } } } },
  responses: {
    201: { description: "Product created", content: { "application/json": { schema: ProductResponse } } },
    400: { description: "Validation error", content: { "application/json": { schema: ErrorResponseSchema } } },
  },
});

registry.registerPath({
  method: "get",
  path: "/products/{id}",
  summary: "Get a product by ID",
  request: { params: z.object({ id: z.string().uuid() }) },
  responses: {
    200: { description: "Product found", content: { "application/json": { schema: ProductResponse } } },
    404: { description: "Product not found", content: { "application/json": { schema: ErrorResponseSchema } } },
  },
});

registry.registerPath({
  method: "post",
  path: "/products/{id}/decrease-stock",
  summary: "Decrease product stock",
  request: {
    params: z.object({ id: z.string().uuid() }),
    body: { content: { "application/json": { schema: DecreaseStockSchema } } },
  },
  responses: {
    200: { description: "Stock decreased", content: { "application/json": { schema: ProductResponse } } },
    404: { description: "Product not found", content: { "application/json": { schema: ErrorResponseSchema } } },
    409: { description: "Out of stock", content: { "application/json": { schema: ErrorResponseSchema } } },
  },
});

// --- Coupon endpoints ---

registry.registerPath({
  method: "post",
  path: "/coupons",
  summary: "Create a coupon",
  request: { body: { content: { "application/json": { schema: CreateCouponSchema } } } },
  responses: {
    201: { description: "Coupon created", content: { "application/json": { schema: CouponResponse } } },
    400: { description: "Validation error", content: { "application/json": { schema: ErrorResponseSchema } } },
  },
});

registry.registerPath({
  method: "get",
  path: "/coupons",
  summary: "Get a coupon by code and userId",
  request: {
    query: z.object({
      code: z.string(),
      userId: z.string(),
    }),
  },
  responses: {
    200: { description: "Coupon found", content: { "application/json": { schema: CouponResponse } } },
    404: { description: "Coupon not found", content: { "application/json": { schema: ErrorResponseSchema } } },
  },
});

// --- Order endpoints ---

registry.registerPath({
  method: "post",
  path: "/orders",
  summary: "Place an order",
  request: { body: { content: { "application/json": { schema: PlaceOrderSchema } } } },
  responses: {
    201: { description: "Order placed", content: { "application/json": { schema: OrderResponse } } },
    400: { description: "Validation error", content: { "application/json": { schema: ErrorResponseSchema } } },
    404: { description: "Product or coupon not found", content: { "application/json": { schema: ErrorResponseSchema } } },
    409: { description: "Out of stock or coupon issue", content: { "application/json": { schema: ErrorResponseSchema } } },
  },
});

registry.registerPath({
  method: "get",
  path: "/orders/{id}",
  summary: "Get an order by ID",
  request: { params: z.object({ id: z.string().uuid() }) },
  responses: {
    200: { description: "Order found", content: { "application/json": { schema: OrderResponse } } },
    404: { description: "Order not found", content: { "application/json": { schema: ErrorResponseSchema } } },
  },
});

registry.registerPath({
  method: "get",
  path: "/orders",
  summary: "Get orders by userId",
  request: {
    query: z.object({
      userId: z.string(),
    }),
  },
  responses: {
    200: {
      description: "Orders found",
      content: { "application/json": { schema: z.array(OrderResponse) } },
    },
  },
});

registry.registerPath({
  method: "post",
  path: "/orders/{id}/cancel",
  summary: "Cancel an order",
  request: { params: z.object({ id: z.string().uuid() }) },
  responses: {
    204: { description: "Order cancelled" },
    404: { description: "Order not found", content: { "application/json": { schema: ErrorResponseSchema } } },
  },
});
