import { describe, it, expect } from "vitest";
import { Product } from "./product.js";
import { readFileSync } from "fs";

const spec = JSON.parse(
  readFileSync("../backend/domain-spec/product.spec.json", "utf-8"),
);

describe("Product.decreaseStock", () => {
  for (const c of spec.decreaseStock) {
    it(c.name, () => {
      const product = new Product("id", "name", 100, c.input.stock);
      if (!c.expected.ok) {
        expect(() => product.decreaseStock(c.input.amount)).toThrow();
      } else {
        product.decreaseStock(c.input.amount);
        expect(product.stock).toBe(c.expected.stock);
      }
    });
  }
});

describe("Product.restoreStock", () => {
  it("restores stock by given amount", () => {
    const product = new Product("id", "name", 100, 5);
    product.restoreStock(3);
    expect(product.stock).toBe(8);
  });

  it("rejects negative amount", () => {
    const product = new Product("id", "name", 100, 5);
    expect(() => product.restoreStock(-1)).toThrow("Invalid amount");
  });
});

describe("Product as AggregateRoot", () => {
  it("has no domain events initially", () => {
    const product = new Product("id", "name", 100, 10);
    expect(product.pullDomainEvents()).toEqual([]);
  });
});
