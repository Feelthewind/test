export interface TransactionManager {
  transactional<T>(work: () => Promise<T>): Promise<T>;
}
