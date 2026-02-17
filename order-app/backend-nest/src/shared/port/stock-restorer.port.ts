export const STOCK_RESTORER = Symbol("STOCK_RESTORER");

export interface StockRestorer {
  restoreStock(productId: string, amount: number): Promise<void>;
}
