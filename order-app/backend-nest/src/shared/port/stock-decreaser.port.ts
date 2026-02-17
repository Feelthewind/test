export const STOCK_DECREASER = Symbol("STOCK_DECREASER");

export interface StockDecreaser {
  decreaseStock(productId: string, amount: number): Promise<void>;
}
