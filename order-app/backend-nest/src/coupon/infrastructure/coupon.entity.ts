import { EntitySchema } from "@mikro-orm/core";
import { Coupon } from "../domain/coupon.js";

export const CouponSchema = new EntitySchema<Coupon>({
  class: Coupon,
  tableName: "coupons",
  properties: {
    id: { type: "string", primary: true },
    code: { type: "string" },
    userId: { type: "string" },
    percent: { type: "number", columnType: "integer" },
    expiresAt: { type: "Date" },
    used: { type: "boolean" },
  },
});
