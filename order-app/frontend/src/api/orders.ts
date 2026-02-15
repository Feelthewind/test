const API_BASE = 'http://localhost:3000';

export interface CreateOrderRequest {
  userId: string;
  couponCode?: string;
  items: {
    productId: string;
    quantity: number;
  }[];
}

export interface CreateOrderResponse {
  orderId: string;
  totalAmount: number;
  discount: number;
  finalAmount: number;
}

export interface Order {
  id: string;
  userId: string;
  items: {
    productId: string;
    name: string;
    price: number;
    quantity: number;
  }[];
  totalAmount: number;
  discount: number;
  finalAmount: number;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
  createdAt: string;
}

export async function createOrder(req: CreateOrderRequest): Promise<CreateOrderResponse> {
  const resp = await fetch(`${API_BASE}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(req),
  });

  if (!resp.ok) {
    const error = await resp.json();
    throw new Error(error.error || 'Failed to create order');
  }

  return resp.json();
}

export async function getOrder(orderId: string): Promise<Order> {
  const resp = await fetch(`${API_BASE}/orders/${orderId}`);

  if (!resp.ok) {
    throw new Error('Order not found');
  }

  return resp.json();
}

export async function cancelOrder(orderId: string): Promise<void> {
  const resp = await fetch(`${API_BASE}/orders/${orderId}/cancel`, {
    method: 'POST',
  });

  if (!resp.ok) {
    const error = await resp.json();
    throw new Error(error.error || 'Failed to cancel order');
  }
}

export async function getMyOrders(userId: string): Promise<Order[]> {
  const resp = await fetch(`${API_BASE}/orders?userId=${userId}`);

  if (!resp.ok) {
    throw new Error('Failed to fetch orders');
  }

  return resp.json();
}
