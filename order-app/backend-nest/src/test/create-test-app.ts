import "reflect-metadata";
import { Test } from "@nestjs/testing";
import { MikroORM } from "@mikro-orm/core";
import { PostgreSqlDriver } from "@mikro-orm/postgresql";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { INestApplication } from "@nestjs/common";
import { ProductModule } from "../product/product.module.js";
import { CouponModule } from "../coupon/coupon.module.js";
import { OrderModule } from "../order/order.module.js";
import { ProductSchema } from "../product/infrastructure/product.entity.js";
import { CouponSchema } from "../coupon/infrastructure/coupon.entity.js";
import { OrderSchema } from "../order/infrastructure/order.entity.js";
import { AppExceptionFilter } from "../shared/filter/app-exception.filter.js";

export async function createTestApp(): Promise<{ app: INestApplication; orm: MikroORM }> {
  const moduleRef = await Test.createTestingModule({
    imports: [
      MikroOrmModule.forRoot({
        driver: PostgreSqlDriver,
        entities: [ProductSchema, CouponSchema, OrderSchema],
        dbName: "testdb",
        host: "localhost",
        port: 5433,
        user: "test",
        password: "test",
        allowGlobalContext: true,
      }),
      EventEmitterModule.forRoot(),
      ProductModule,
      CouponModule,
      OrderModule,
    ],
  }).compile();

  const app = moduleRef.createNestApplication();
  app.useGlobalFilters(new AppExceptionFilter());
  await app.init();

  const orm = moduleRef.get(MikroORM);
  await orm.schema.refreshDatabase();

  return { app, orm };
}
