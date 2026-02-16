import { EntityManager } from "@mikro-orm/postgresql";
import { Product } from "./product.js";
import { ProductRepository } from "./product.repo.interface.js";
import { ProductSchema } from "./product.entity.js";

export class MikroProductRepository implements ProductRepository {
  constructor(private em: EntityManager) {}

  async create(product: Product): Promise<void> {
    const entity = this.em.create(ProductSchema, product);
    await this.em.persistAndFlush(entity);
  }

  async findById(id: string): Promise<Product | null> {
    return this.em.findOne(ProductSchema, { id });
  }

  async update(): Promise<void> {
    await this.em.flush();
  }
}
