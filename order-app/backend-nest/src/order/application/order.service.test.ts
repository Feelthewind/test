import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import "reflect-metadata";
import { Test } from "@nestjs/testing";
import { MikroORM, EntityManager } from "@mikro-orm/core";
import { PostgreSqlDriver } from "@mikro-orm/postgresql";
import { MikroOrmModule } from "@mikro-orm/nestjs";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { INestApplication } from "@nestjs/common";
import { ProductModule } from "../../product/product.module.js";
import { CouponModule } from "../../coupon/coupon.module.js";
import { OrderModule } from "../../order/order.module.js";
import { OrderService, OrderItemInput } from "./order.service.js";
import { ProductSchema } from "../../product/infrastructure/product.entity.js";
import { CouponSchema } from "../../coupon/infrastructure/coupon.entity.js";
import { OrderSchema } from "../infrastructure/order.entity.js";
import { Product } from "../../product/domain/product.js";
import { Coupon } from "../../coupon/domain/coupon.js";

const ITEMS: OrderItemInput[] = [
  { productId: "p-1", quantity: 2 },
  { productId: "p-2", quantity: 1 },
];

describe("OrderService", () => {
  let app: INestApplication;
  let orm: MikroORM;
  let em: EntityManager;
  let service: OrderService;

  async function seedProducts() {
    const p1 = em.create(ProductSchema, new Product("p-1", "상품A", 10000, 10));
    const p2 = em.create(ProductSchema, new Product("p-2", "상품B", 5000, 5));
    await em.persistAndFlush([p1, p2]);
    em.clear();
  }

  beforeAll(async () => {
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

    app = moduleRef.createNestApplication();
    await app.init();

    orm = moduleRef.get(MikroORM);
    await orm.schema.refreshDatabase();
    em = orm.em;
    service = moduleRef.get(OrderService);
  });

  beforeEach(async () => {
    await em.nativeDelete(OrderSchema, {});
    await em.nativeDelete(CouponSchema, {});
    await em.nativeDelete(ProductSchema, {});
    em.clear();
  });

  afterAll(async () => {
    await app.close();
  });

  describe("placeOrder", () => {
    it("주문 시 상품 재고를 차감한다", async () => {
      await seedProducts();

      await service.placeOrder("user-1", ITEMS);

      em.clear();
      const p1 = await em.findOne(ProductSchema, { id: "p-1" });
      const p2 = await em.findOne(ProductSchema, { id: "p-2" });
      expect(p1!.stock).toBe(8);
      expect(p2!.stock).toBe(4);
    });

    it("재고가 부족하면 에러를 던진다", async () => {
      await seedProducts();

      await expect(
        service.placeOrder("user-1", [{ productId: "p-1", quantity: 100 }])
      ).rejects.toThrow();
    });

    it("주문이 CONFIRMED 상태로 반환된다", async () => {
      await seedProducts();

      const order = await service.placeOrder("user-1", ITEMS);

      expect(order.status).toBe("CONFIRMED");
    });
  });

  describe("placeOrder with coupon", () => {
    it("쿠폰을 적용하면 할인이 반영되고 쿠폰이 사용 처리된다", async () => {
      await seedProducts();
      const coupon = em.create(CouponSchema, new Coupon("c1", "SAVE20", "user-1", 20, new Date("2099-01-01"), false));
      await em.persistAndFlush(coupon);
      em.clear();

      const order = await service.placeOrder("user-1", ITEMS, "SAVE20");

      expect(order.discount).toBe(20);
      expect(order.finalAmount).toBe(20000);

      em.clear();
      const found = await em.findOne(CouponSchema, { code: "SAVE20", userId: "user-1" });
      expect(found!.used).toBe(true);
    });

    it("존재하지 않는 쿠폰이면 에러를 던진다", async () => {
      await seedProducts();

      await expect(
        service.placeOrder("user-1", ITEMS, "INVALID")
      ).rejects.toThrow();
    });

    it("사용된 쿠폰이면 에러를 던진다", async () => {
      await seedProducts();
      const coupon = em.create(CouponSchema, new Coupon("c1", "USED", "user-1", 20, new Date("2099-01-01"), true));
      await em.persistAndFlush(coupon);
      em.clear();

      await expect(
        service.placeOrder("user-1", ITEMS, "USED")
      ).rejects.toThrow();
    });
  });
});
