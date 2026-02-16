import { MikroORM } from "@mikro-orm/postgresql";
import { ProductSchema } from "./product/product.entity.js";
import { CouponSchema } from "./coupon/coupon.entity.js";
import { OrderSchema } from "./order/order.entity.js";
import { createApp } from "./app.js";

const PORT = process.env.PORT || 3000;

async function main() {
  const orm = await MikroORM.init({
    entities: [ProductSchema, CouponSchema, OrderSchema],
    dbName: "orderdb",
    host: "localhost",
    port: 5432,
    user: "dev",
    password: "dev",
  });

  const app = createApp(orm.em);

  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

main();
