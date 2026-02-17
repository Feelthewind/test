export const STOCK_DECREASER = Symbol("STOCK_DECREASER");

/** Port for decreasing product stock within its own aggregate transaction. */
export interface StockDecreaser {
  decreaseStock(productId: string, amount: number): Promise<void>;
}
