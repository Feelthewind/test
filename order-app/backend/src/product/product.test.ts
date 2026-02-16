import { describe, it, expect } from "vitest";
import { ErrOutOfStock, ErrInvalidAmount, Product } from "./product.js";

function createProduct(overrides?: Partial<Product>): Product {
  const defaults = { id: "product-1", name: "테스트 상품", price: 10000, stock: 10 };
  const props = { ...defaults, ...overrides };
  return new Product(props.id, props.name, props.price, props.stock);
}

describe("decreaseStock", () => {
  it("재고보다 적은 수량을 차감하면 재고가 줄어든다", () => {
    const product = createProduct();
    product.decreaseStock(5);
    expect(product.stock).toBe(5);
  });

  it("재고와 동일한 수량을 차감하면 재고가 0이 된다", () => {
    const product = createProduct();
    product.decreaseStock(10);
    expect(product.stock).toBe(0);
  });

  it("재고보다 많은 수량을 차감하면 ErrOutOfStock 에러를 던진다", () => {
    const product = createProduct();
    expect(() => product.decreaseStock(11)).toThrow(ErrOutOfStock());
  });

  it("차감 수량이 음수이면 ErrInvalidAmount 에러를 던진다", () => {
    const product = createProduct();
    expect(() => product.decreaseStock(-1)).toThrow(ErrInvalidAmount());
  });
});
