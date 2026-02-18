export interface ProductInfo {
  id: string;
  name: string;
  price: number;
  stock: number;
}

export interface ProductInfoReader {
  readProduct(id: string): Promise<ProductInfo>;
}
