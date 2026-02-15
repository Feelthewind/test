import { describe, it, expect } from "vitest";
import { decreaseStock, ErrOutOfStock, ErrInvalidAmount, Product } from "./product.js";

function createProduct(overrides?: Partial<Product>): Product {
  return {
    id: "product-1",
    name: "테스트 상품",
    price: 10000,
    stock: 10,
    ...overrides,
  };
}

describe("decreaseStock", () => {
  it("재고보다 적은 수량을 차감하면 차감된 상품을 반환한다", () => {
    const product = createProduct();
    const decreased = decreaseStock(product, 5);
    expect(decreased.stock).toBe(5);
  });

  it("재고와 동일한 수량을 차감하면 재고가 0인 상품을 반환한다", () => {
    const product = createProduct();
    const decreased = decreaseStock(product, 10);
    expect(decreased.stock).toBe(0);
  });

  it("재고보다 많은 수량을 차감하면 ErrOutOfStock 에러를 던진다", () => {
    const product = createProduct();
    expect(() => decreaseStock(product, 11)).toThrow(ErrOutOfStock());
  });

  it("차감 수량이 음수이면 ErrInvalidAmount 에러를 던진다", () => {
    const product = createProduct();
    expect(() => decreaseStock(product, -1)).toThrow(ErrInvalidAmount());
  });
});
