export const STOCK_RESTORER = Symbol("STOCK_RESTORER");

/** Port for restoring product stock as a compensation action. */
export interface StockRestorer {
  restoreStock(productId: string, amount: number): Promise<void>;
}
