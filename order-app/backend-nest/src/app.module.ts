import { Module } from "@nestjs/common";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { PostgreSqlDriver } from "@mikro-orm/postgresql";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { ProductModule } from "./product/product.module.js";
import { CouponModule } from "./coupon/coupon.module.js";
import { OrderModule } from "./order/order.module.js";
import { ProductSchema } from "./product/infrastructure/product.entity.js";
import { CouponSchema } from "./coupon/infrastructure/coupon.entity.js";
import { OrderSchema } from "./order/infrastructure/order.entity.js";

@Module({
  imports: [
    MikroOrmModule.forRoot({
      driver: PostgreSqlDriver,
      entities: [ProductSchema, CouponSchema, OrderSchema],
      dbName: "orderdb",
      host: "localhost",
      port: 5432,
      user: "dev",
      password: "dev",
      allowGlobalContext: true,
    }),
    EventEmitterModule.forRoot(),
    ProductModule,
    CouponModule,
    OrderModule,
  ],
})
export class AppModule {}
