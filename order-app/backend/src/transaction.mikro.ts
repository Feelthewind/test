import { EntityManager } from "@mikro-orm/postgresql";
import { TransactionManager } from "./transaction.js";

export class MikroTransactionManager implements TransactionManager {
  constructor(private em: EntityManager) {}

  async transactional<T>(work: () => Promise<T>): Promise<T> {
    return this.em.transactional(async () => work());
  }
}
