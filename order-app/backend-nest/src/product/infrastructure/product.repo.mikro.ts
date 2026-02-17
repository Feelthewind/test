import { Injectable } from "@nestjs/common";
import { EntityManager } from "@mikro-orm/postgresql";
import { Product } from "../domain/product.js";
import { ProductRepository } from "../port/product.repo.interface.js";
import { ProductSchema } from "./product.entity.js";

@Injectable()
export class MikroProductRepository implements ProductRepository {
  constructor(private readonly em: EntityManager) {}

  async create(product: Product): Promise<void> {
    const entity = this.em.create(ProductSchema, product);
    await this.em.persistAndFlush(entity);
  }

  async findById(id: string): Promise<Product | null> {
    return this.em.findOne(ProductSchema, { id });
  }

  async update(_product: Product): Promise<void> {
    await this.em.flush();
  }
}
