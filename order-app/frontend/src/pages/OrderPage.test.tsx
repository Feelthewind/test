import { describe, it, expect } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "../test/server";
import { renderWithProviders } from "../test/render";
import {
  productList,
  placeOrderResponse,
  placeOrderWithCouponResponse,
  errorOutOfStock,
} from "#shared/fixtures";
import { OrderPage } from "./OrderPage";

describe("주문 페이지", () => {
  it("상품 목록이 보인다", async () => {
    renderWithProviders(<OrderPage />);

    expect(await screen.findByText("상품A")).toBeInTheDocument();
    expect(screen.getByText("10,000원")).toBeInTheDocument();
    expect(screen.getByText("상품B")).toBeInTheDocument();
    expect(screen.getByText("5,000원")).toBeInTheDocument();
  });

  it("품절 상품은 담기 버튼이 비활성화된다", async () => {
    renderWithProviders(<OrderPage />);

    await screen.findByText("상품A");

    const outOfStockCard = screen.getByText("품절상품").closest("[data-testid]")!;
    expect(within(outOfStockCard).getByRole("button", { name: "담기" })).toBeDisabled();
  });

  it("담기를 누르면 장바구니에 상품이 나타난다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<OrderPage />);

    await screen.findByText("상품A");
    await user.click(screen.getAllByRole("button", { name: "담기" })[0]);

    expect(screen.getByText("장바구니 (1)")).toBeInTheDocument();
    const cart = screen.getByTestId("cart");
    expect(within(cart).getByText("상품A")).toBeInTheDocument();
  });

  it("같은 상품을 두 번 담으면 수량이 증가한다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<OrderPage />);

    await screen.findByText("상품A");
    const addButton = screen.getAllByRole("button", { name: "담기" })[0];
    await user.click(addButton);
    await user.click(addButton);

    const cart = screen.getByTestId("cart");
    expect(within(cart).getByText("2")).toBeInTheDocument();
    expect(within(cart).getByText("20,000원")).toBeInTheDocument();
  });

  it("장바구니에서 수량을 조절할 수 있다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<OrderPage />);

    await screen.findByText("상품A");
    await user.click(screen.getAllByRole("button", { name: "담기" })[0]);

    const cart = screen.getByTestId("cart");
    await user.click(within(cart).getByRole("button", { name: "+" }));
    expect(within(cart).getByText("2")).toBeInTheDocument();

    await user.click(within(cart).getByRole("button", { name: "-" }));
    expect(within(cart).getByText("1")).toBeInTheDocument();
  });

  it("수량을 0으로 줄이면 장바구니에서 제거된다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<OrderPage />);

    await screen.findByText("상품A");
    await user.click(screen.getAllByRole("button", { name: "담기" })[0]);

    const cart = screen.getByTestId("cart");
    await user.click(within(cart).getByRole("button", { name: "-" }));

    expect(within(cart).queryByText("상품A")).not.toBeInTheDocument();
    expect(screen.getByText("장바구니 (0)")).toBeInTheDocument();
  });

  it("장바구니가 비어있으면 주문 버튼이 비활성화된다", async () => {
    renderWithProviders(<OrderPage />);

    await screen.findByText("상품A");

    expect(screen.getByRole("button", { name: "주문하기" })).toBeDisabled();
  });

  it("주문하기를 누르면 주문 완료가 보인다", async () => {
    const user = userEvent.setup();
    renderWithProviders(<OrderPage />);

    await screen.findByText("상품A");
    await user.click(screen.getAllByRole("button", { name: "담기" })[0]);
    await user.click(screen.getByRole("button", { name: "주문하기" }));

    expect(await screen.findByText("주문이 완료되었습니다")).toBeInTheDocument();
    expect(screen.getByText("25,000원")).toBeInTheDocument();
  });

  it("쿠폰을 적용하면 할인된 금액이 보인다", async () => {
    server.use(
      http.post("http://localhost:3000/orders", () => {
        return HttpResponse.json(placeOrderWithCouponResponse, { status: 201 });
      }),
    );

    const user = userEvent.setup();
    renderWithProviders(<OrderPage />);

    await screen.findByText("상품A");
    await user.click(screen.getAllByRole("button", { name: "담기" })[0]);

    await user.type(screen.getByPlaceholderText("쿠폰 코드"), "SAVE20");
    await user.click(screen.getByRole("button", { name: "적용" }));

    await user.click(screen.getByRole("button", { name: "주문하기" }));

    expect(await screen.findByText("주문이 완료되었습니다")).toBeInTheDocument();
    expect(screen.getByText("20% 할인")).toBeInTheDocument();
    expect(screen.getByText("20,000원")).toBeInTheDocument();
  });

  it("재고 부족이면 에러 메시지가 보인다", async () => {
    server.use(
      http.post("http://localhost:3000/orders", () => {
        return HttpResponse.json(errorOutOfStock, { status: 409 });
      }),
    );

    const user = userEvent.setup();
    renderWithProviders(<OrderPage />);

    await screen.findByText("상품A");
    await user.click(screen.getAllByRole("button", { name: "담기" })[0]);
    await user.click(screen.getByRole("button", { name: "주문하기" }));

    expect(await screen.findByText("재고가 부족합니다")).toBeInTheDocument();
  });
});
