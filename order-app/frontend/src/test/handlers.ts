import { http, HttpResponse } from "msw";
import { getGetProductsIdResponseMock, getPostOrdersMockHandler } from "../api/generated/default/default.msw";

const API_BASE = "http://localhost:3000";

const productA = { ...getGetProductsIdResponseMock(), id: "p-1", name: "상품A", price: 10000, stock: 5 };
const productB = { ...getGetProductsIdResponseMock(), id: "p-2", name: "상품B", price: 5000, stock: 3 };
const productOutOfStock = { ...getGetProductsIdResponseMock(), id: "p-3", name: "품절상품", price: 8000, stock: 0 };

export const products = [productA, productB, productOutOfStock];

export const handlers = [
  http.get(`${API_BASE}/products`, () => HttpResponse.json(products)),
  getPostOrdersMockHandler(),
];
