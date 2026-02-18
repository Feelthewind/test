import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { customFetch, ApiError } from "../api/client";
import type { Product, Order } from "../api/generated/model";

interface CartItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
}

const ERROR_MESSAGES: Record<string, string> = {
  OUT_OF_STOCK: "재고가 부족합니다",
  PRODUCT_NOT_FOUND: "상품을 찾을 수 없습니다",
  COUPON_NOT_FOUND: "쿠폰을 찾을 수 없습니다",
  COUPON_USED: "이미 사용된 쿠폰입니다",
  COUPON_EXPIRED: "만료된 쿠폰입니다",
};

export function formatPrice(price: number): string {
  return `${price.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")}원`;
}

export function OrderPage() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ["/products"],
    queryFn: ({ signal }) =>
      customFetch({ url: "/products", method: "GET", signal }),
  });

  const orderMutation = useMutation({
    mutationFn: (data: {
      userId: string;
      items: { productId: string; quantity: number }[];
      couponCode?: string;
    }) =>
      customFetch<Order>({
        url: "/orders",
        method: "POST",
        data,
      }),
    onSuccess: (data) => {
      setCompletedOrder(data);
      setError(null);
    },
    onError: (err: unknown) => {
      if (err instanceof ApiError) {
        setError(ERROR_MESSAGES[err.code] || err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      }
    },
  });

  const addToCart = (product: Product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.productId === product.id);
      if (existing) {
        return prev.map((item) =>
          item.productId === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          price: product.price,
          quantity: 1,
        },
      ];
    });
  };

  const changeQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  };

  const handleOrder = () => {
    setError(null);
    orderMutation.mutate({
      userId: "user-1",
      items: cart.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
      ...(appliedCoupon ? { couponCode: appliedCoupon } : {}),
    });
  };

  if (completedOrder) {
    return (
      <div>
        <h2>주문이 완료되었습니다</h2>
        {completedOrder.discount > 0 && (
          <p>{completedOrder.discount}% 할인</p>
        )}
        <p>{formatPrice(completedOrder.finalAmount)}</p>
      </div>
    );
  }

  return (
    <div>
      <div>
        {products.map((product) => (
          <div key={product.id} data-testid={`product-${product.id}`}>
            <span>{product.name}</span>
            <span>{formatPrice(product.price)}</span>
            {product.stock === 0 && <span>품절</span>}
            <button onClick={() => addToCart(product)} disabled={product.stock === 0}>
              담기
            </button>
          </div>
        ))}
      </div>

      <div data-testid="cart">
        <h3>장바구니 ({cart.length})</h3>
        {cart.map((item) => (
          <div key={item.productId}>
            <span>{item.name}</span>
            <span>{item.quantity}</span>
            <span>{formatPrice(item.price * item.quantity)}</span>
            <button onClick={() => changeQuantity(item.productId, -1)}>-</button>
            <button onClick={() => changeQuantity(item.productId, 1)}>+</button>
          </div>
        ))}
      </div>

      <div>
        <input
          placeholder="쿠폰 코드"
          value={couponCode}
          onChange={(e) => setCouponCode(e.target.value)}
        />
        <button onClick={() => setAppliedCoupon(couponCode)}>적용</button>
      </div>

      <button onClick={handleOrder} disabled={cart.length === 0}>
        주문하기
      </button>

      {error && <p>{error}</p>}
    </div>
  );
}
