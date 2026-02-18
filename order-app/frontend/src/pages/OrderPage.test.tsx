import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "../test/server";
import { renderWithProviders } from "../test/render";
import { products } from "../test/handlers";
import { getPostOrdersResponseMock } from "../api/generated/default/default.msw";
import { OrderPage, formatPrice } from "./OrderPage";

const API_BASE = "http://localhost:3000";

async function renderAndWait() {
  const user = userEvent.setup();
  renderWithProviders(<OrderPage />);
  await screen.findByText(products[0].name);
  return user;
}

async function addToCart(user: UserEvent, productId: string) {
  const productCard = screen.getByTestId(`product-${productId}`);
  await user.click(within(productCard).getByRole("button", { name: "담기" }));
}

describe("주문 페이지", () => {
  it("상품 목록이 보인다", async () => {
    await renderAndWait();

    for (const product of products) {
      expect(screen.getByText(product.name)).toBeInTheDocument();
      expect(screen.getByText(formatPrice(product.price))).toBeInTheDocument();
    }
  });

  it("품절 상품은 담기 버튼이 비활성화된다", async () => {
    await renderAndWait();

    const outOfStockProduct = products.find((p) => p.stock === 0)!;
    const outOfStockCard = screen.getByTestId(`product-${outOfStockProduct.id}`);
    expect(within(outOfStockCard).getByRole("button", { name: "담기" })).toBeDisabled();
  });

  it("담기를 누르면 장바구니에 상품이 나타난다", async () => {
    const user = await renderAndWait();

    await addToCart(user, products[0].id);

    expect(screen.getByText("장바구니 (1)")).toBeInTheDocument();
    const cart = screen.getByTestId("cart");
    expect(within(cart).getByText(products[0].name)).toBeInTheDocument();
  });

  it("같은 상품을 두 번 담으면 수량이 증가한다", async () => {
    const user = await renderAndWait();

    await addToCart(user, products[0].id);
    await addToCart(user, products[0].id);

    const cart = screen.getByTestId("cart");
    expect(within(cart).getByText("2")).toBeInTheDocument();
    expect(within(cart).getByText(formatPrice(products[0].price * 2))).toBeInTheDocument();
  });

  it("장바구니에서 수량을 조절할 수 있다", async () => {
    const user = await renderAndWait();

    await addToCart(user, products[0].id);

    const cart = screen.getByTestId("cart");
    await user.click(within(cart).getByRole("button", { name: "+" }));
    expect(within(cart).getByText("2")).toBeInTheDocument();

    await user.click(within(cart).getByRole("button", { name: "-" }));
    expect(within(cart).getByText("1")).toBeInTheDocument();
  });

  it("수량을 0으로 줄이면 장바구니에서 제거된다", async () => {
    const user = await renderAndWait();

    await addToCart(user, products[0].id);

    const cart = screen.getByTestId("cart");
    await user.click(within(cart).getByRole("button", { name: "-" }));

    expect(within(cart).queryByText(products[0].name)).not.toBeInTheDocument();
    expect(screen.getByText("장바구니 (0)")).toBeInTheDocument();
  });

  it("장바구니가 비어있으면 주문 버튼이 비활성화된다", async () => {
    await renderAndWait();

    expect(screen.getByRole("button", { name: "주문하기" })).toBeDisabled();
  });

  it("주문하기를 누르면 주문 완료가 보인다", async () => {
    const orderResponse = getPostOrdersResponseMock({
      discount: 0,
      finalAmount: products[0].price,
      status: "PENDING",
    });
    server.use(
      http.post(`${API_BASE}/orders`, () => {
        return HttpResponse.json(orderResponse, { status: 201 });
      }),
    );

    const user = await renderAndWait();
    await addToCart(user, products[0].id);
    await user.click(screen.getByRole("button", { name: "주문하기" }));

    expect(await screen.findByText("주문이 완료되었습니다")).toBeInTheDocument();
    expect(screen.getByText(formatPrice(orderResponse.finalAmount))).toBeInTheDocument();
  });

  it("쿠폰을 적용하면 할인된 금액이 보인다", async () => {
    const orderResponse = getPostOrdersResponseMock({
      discount: 20,
      finalAmount: products[0].price * 2 * 0.8,
      status: "PENDING",
    });
    server.use(
      http.post(`${API_BASE}/orders`, () => {
        return HttpResponse.json(orderResponse, { status: 201 });
      }),
    );

    const user = await renderAndWait();
    await addToCart(user, products[0].id);
    await addToCart(user, products[0].id);

    await user.type(screen.getByPlaceholderText("쿠폰 코드"), "SAVE20");
    await user.click(screen.getByRole("button", { name: "적용" }));

    await user.click(screen.getByRole("button", { name: "주문하기" }));

    expect(await screen.findByText("주문이 완료되었습니다")).toBeInTheDocument();
    expect(screen.getByText(`${orderResponse.discount}% 할인`)).toBeInTheDocument();
    expect(screen.getByText(formatPrice(orderResponse.finalAmount))).toBeInTheDocument();
  });

  it("재고 부족이면 에러 메시지가 보인다", async () => {
    server.use(
      http.post(`${API_BASE}/orders`, () => {
        return HttpResponse.json({ code: "OUT_OF_STOCK", message: "Product out of stock" }, { status: 409 });
      }),
    );

    const user = await renderAndWait();
    await addToCart(user, products[0].id);
    await user.click(screen.getByRole("button", { name: "주문하기" }));

    expect(await screen.findByText("재고가 부족합니다")).toBeInTheDocument();
  });

  it("쿠폰 미존재이면 에러 메시지가 보인다", async () => {
    server.use(
      http.post(`${API_BASE}/orders`, () => {
        return HttpResponse.json({ code: "COUPON_NOT_FOUND", message: "Coupon not found" }, { status: 404 });
      }),
    );

    const user = await renderAndWait();
    await addToCart(user, products[0].id);
    await user.click(screen.getByRole("button", { name: "주문하기" }));

    expect(await screen.findByText("쿠폰을 찾을 수 없습니다")).toBeInTheDocument();
  });

  it("이미 사용된 쿠폰이면 에러 메시지가 보인다", async () => {
    server.use(
      http.post(`${API_BASE}/orders`, () => {
        return HttpResponse.json({ code: "COUPON_USED", message: "Coupon already used" }, { status: 409 });
      }),
    );

    const user = await renderAndWait();
    await addToCart(user, products[0].id);
    await user.click(screen.getByRole("button", { name: "주문하기" }));

    expect(await screen.findByText("이미 사용된 쿠폰입니다")).toBeInTheDocument();
  });

  it("만료된 쿠폰이면 에러 메시지가 보인다", async () => {
    server.use(
      http.post(`${API_BASE}/orders`, () => {
        return HttpResponse.json({ code: "COUPON_EXPIRED", message: "Coupon expired" }, { status: 409 });
      }),
    );

    const user = await renderAndWait();
    await addToCart(user, products[0].id);
    await user.click(screen.getByRole("button", { name: "주문하기" }));

    expect(await screen.findByText("만료된 쿠폰입니다")).toBeInTheDocument();
  });

  it("네트워크 에러이면 에러 메시지가 보인다", async () => {
    server.use(
      http.post(`${API_BASE}/orders`, () => {
        return HttpResponse.error();
      }),
    );

    const user = await renderAndWait();
    await addToCart(user, products[0].id);
    await user.click(screen.getByRole("button", { name: "주문하기" }));

    expect(await screen.findByText(/Failed to fetch/)).toBeInTheDocument();
  });
});
