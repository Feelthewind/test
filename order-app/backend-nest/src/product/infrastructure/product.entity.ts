import { EntitySchema } from "@mikro-orm/core";
import { Product } from "../domain/product.js";

export const ProductSchema = new EntitySchema<Product>({
  class: Product,
  tableName: "products",
  properties: {
    id: { type: "string", primary: true },
    name: { type: "string" },
    price: { type: "number", columnType: "integer" },
    stock: { type: "number", columnType: "integer" },
  },
});
