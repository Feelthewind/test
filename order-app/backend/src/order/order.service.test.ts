import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import { MikroORM } from "@mikro-orm/postgresql";
import { OrderService, OrderItemInput } from "./order.service.js";
import { ErrOrderNotFound } from "./order.js";
import { OrderSchema } from "./order.entity.js";
import { MikroOrderRepository } from "./order.repo.mikro.js";
import { Product, ErrProductNotFound } from "../product/product.js";
import { ProductSchema } from "../product/product.entity.js";
import { MikroProductRepository } from "../product/product.repo.mikro.js";
import { ProductService } from "../product/product.service.js";
import { Coupon, ErrCouponNotFound } from "../coupon/coupon.js";
import { CouponSchema } from "../coupon/coupon.entity.js";
import { MikroCouponRepository } from "../coupon/coupon.repo.mikro.js";
import { createTestORM } from "../test/create-test-orm.js";
import { MikroTransactionManager } from "../transaction.mikro.js";

const ITEMS: OrderItemInput[] = [
  { productId: "p-1", quantity: 2 },
  { productId: "p-2", quantity: 1 },
];

describe("OrderService", () => {
  let orm: MikroORM;
  let service: OrderService;
  let productRepo: MikroProductRepository;
  let couponRepo: MikroCouponRepository;

  async function seedProducts() {
    await productRepo.create(new Product("p-1", "상품A", 10000, 10));
    await productRepo.create(new Product("p-2", "상품B", 5000, 5));
    orm.em.clear();
  }

  beforeAll(async () => {
    orm = await createTestORM([ProductSchema, CouponSchema, OrderSchema]);
  });

  beforeEach(async () => {
    await orm.em.nativeDelete(OrderSchema, {});
    await orm.em.nativeDelete(CouponSchema, {});
    await orm.em.nativeDelete(ProductSchema, {});
    orm.em.clear();
    productRepo = new MikroProductRepository(orm.em);
    couponRepo = new MikroCouponRepository(orm.em);
    service = new OrderService(
      new MikroOrderRepository(orm.em),
      new ProductService(productRepo),
      couponRepo,
      new MikroTransactionManager(orm.em),
    );
  });

  afterAll(async () => {
    await orm.close(true);
  });

  describe("placeOrder", () => {
    it("주문을 생성하고 저장한다", async () => {
      await seedProducts();

      const order = await service.placeOrder("user-1", ITEMS);

      const found = await service.getOrder(order.id);
      expect(found.userId).toBe("user-1");
      expect(found.totalAmount).toBe(25000);
      expect(found.items).toEqual([
        { productId: "p-1", name: "상품A", price: 10000, quantity: 2 },
        { productId: "p-2", name: "상품B", price: 5000, quantity: 1 },
      ]);
    });

    it("주문 시 상품 재고를 차감한다", async () => {
      await seedProducts();

      await service.placeOrder("user-1", ITEMS);

      orm.em.clear();
      const p1 = await productRepo.findById("p-1");
      const p2 = await productRepo.findById("p-2");
      expect(p1!.stock).toBe(8);
      expect(p2!.stock).toBe(4);
    });

    it("존재하지 않는 상품이면 에러를 던진다", async () => {
      await expect(
        service.placeOrder("user-1", [{ productId: "nonexistent", quantity: 1 }])
      ).rejects.toThrow(ErrProductNotFound());
    });

    it("재고가 부족하면 주문이 생성되지 않는다", async () => {
      await seedProducts();

      await expect(
        service.placeOrder("user-1", [{ productId: "p-1", quantity: 100 }])
      ).rejects.toThrow();

      const orders = await service.getOrdersByUser("user-1");
      expect(orders).toHaveLength(0);
    });
  });

  describe("placeOrderWithCoupon", () => {
    it("할인이 반영된 주문을 생성한다", async () => {
      await seedProducts();
      await couponRepo.create(new Coupon("c1", "SAVE20", "user-1", 20, new Date("2099-01-01"), false));
      orm.em.clear();

      const order = await service.placeOrderWithCoupon("user-1", ITEMS, "SAVE20");

      expect(order.discount).toBe(20);
      expect(order.finalAmount).toBe(20000);
    });

    it("쿠폰이 사용 처리된다", async () => {
      await seedProducts();
      await couponRepo.create(new Coupon("c1", "SAVE20", "user-1", 20, new Date("2099-01-01"), false));
      orm.em.clear();

      await service.placeOrderWithCoupon("user-1", ITEMS, "SAVE20");

      orm.em.clear();
      const found = await couponRepo.findByCodeAndUserId("SAVE20", "user-1");
      expect(found!.used).toBe(true);
    });

    it("존재하지 않는 쿠폰이면 주문이 생성되지 않는다", async () => {
      await seedProducts();

      await expect(
        service.placeOrderWithCoupon("user-1", ITEMS, "INVALID")
      ).rejects.toThrow(ErrCouponNotFound());

      const orders = await service.getOrdersByUser("user-1");
      expect(orders).toHaveLength(0);
    });

    it("사용된 쿠폰이면 주문이 생성되지 않는다", async () => {
      await seedProducts();
      await couponRepo.create(new Coupon("c1", "USED", "user-1", 20, new Date("2099-01-01"), true));
      orm.em.clear();

      await expect(
        service.placeOrderWithCoupon("user-1", ITEMS, "USED")
      ).rejects.toThrow();

      const orders = await service.getOrdersByUser("user-1");
      expect(orders).toHaveLength(0);
    });
  });

  describe("getOrder", () => {
    it("존재하는 주문을 반환한다", async () => {
      await seedProducts();
      const order = await service.placeOrder("user-1", ITEMS);

      const found = await service.getOrder(order.id);

      expect(found.userId).toBe("user-1");
      expect(found.totalAmount).toBe(25000);
      expect(found.status).toBe("PENDING");
    });

    it("존재하지 않는 주문이면 ErrOrderNotFound를 던진다", async () => {
      await expect(service.getOrder("nonexistent")).rejects.toThrow(
        ErrOrderNotFound()
      );
    });
  });

  describe("getOrdersByUser", () => {
    it("해당 사용자의 주문 목록을 반환한다", async () => {
      await seedProducts();
      await service.placeOrder("user-1", ITEMS);
      await service.placeOrder("user-1", ITEMS);
      await service.placeOrder("user-2", ITEMS);

      const orders = await service.getOrdersByUser("user-1");

      expect(orders).toHaveLength(2);
    });

    it("주문이 없으면 빈 배열을 반환한다", async () => {
      const orders = await service.getOrdersByUser("nobody");

      expect(orders).toEqual([]);
    });
  });

  describe("cancelOrder", () => {
    it("주문을 취소하고 저장한다", async () => {
      await seedProducts();
      const order = await service.placeOrder("user-1", ITEMS);

      await service.cancelOrder(order.id);

      const found = await service.getOrder(order.id);
      expect(found.status).toBe("CANCELLED");
    });

    it("존재하지 않는 주문이면 ErrOrderNotFound를 던진다", async () => {
      await expect(service.cancelOrder("nonexistent")).rejects.toThrow(
        ErrOrderNotFound()
      );
    });
  });
});
