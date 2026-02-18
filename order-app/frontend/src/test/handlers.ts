import { http, HttpResponse } from "msw";
import { productList, placeOrderResponse } from "#shared/fixtures";

export const handlers = [
  http.get("http://localhost:3000/products", () => {
    return HttpResponse.json(productList);
  }),

  http.post("http://localhost:3000/orders", () => {
    return HttpResponse.json(placeOrderResponse, { status: 201 });
  }),
];
