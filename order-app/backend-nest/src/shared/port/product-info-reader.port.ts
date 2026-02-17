export const PRODUCT_INFO_READER = Symbol("PRODUCT_INFO_READER");

/** Read-only product information used by other aggregates. */
export interface ProductInfo {
  id: string;
  name: string;
  price: number;
  stock: number;
}

/** Port for reading product info without modifying state. */
export interface ProductInfoReader {
  readProduct(id: string): Promise<ProductInfo>;
}
