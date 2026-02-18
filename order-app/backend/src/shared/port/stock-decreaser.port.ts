export interface StockDecreaser {
  decreaseStock(productId: string, amount: number): Promise<void>;
}
