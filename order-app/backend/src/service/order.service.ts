import { Order, createOrder as domainCreateOrder, applyDiscount, cancelOrder as domainCancelOrder, ErrOrderNotFound } from '../domain/order.js';
import { Product, ErrProductNotFound, ErrOutOfStock } from '../domain/product.js';
import { ErrCouponNotFound, validateCoupon } from '../domain/coupon.js';
import { OrderRepository, ProductRepository, CouponRepository } from '../repository/interfaces.js';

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

export class OrderService {
  constructor(
    private orderRepo: OrderRepository,
    private productRepo: ProductRepository,
    private couponRepo: CouponRepository
  ) {}

  async createOrder(req: CreateOrderRequest): Promise<CreateOrderResponse> {
    // 1. 각 상품 조회 및 재고 확인
    const products: Product[] = [];
    for (const item of req.items) {
      const product = await this.productRepo.findById(item.productId);
      if (!product) {
        throw ErrProductNotFound();
      }
      const stock = await this.productRepo.checkStock(item.productId);
      if (stock < item.quantity) {
        throw ErrOutOfStock();
      }
      products.push(product);
    }

    // 2. 쿠폰 확인
    let couponPercent = 0;
    if (req.couponCode) {
      const coupon = await this.couponRepo.findByCode(req.couponCode);
      if (!coupon) {
        throw ErrCouponNotFound();
      }
      validateCoupon(coupon);
      couponPercent = coupon.percent;
    }

    // 3. Order 생성 (domain)
    const orderItems = req.items.map((item, i) => ({
      productId: item.productId,
      name: products[i].name,
      price: products[i].price,
      quantity: item.quantity,
    }));

    let order = domainCreateOrder(req.userId, orderItems);

    // 4. 쿠폰 할인 적용
    if (couponPercent > 0) {
      order = applyDiscount(order, couponPercent);
    }

    // 5. 재고 감소
    for (const item of req.items) {
      await this.productRepo.decreaseStock(item.productId, item.quantity);
    }

    // 6. Order 저장
    await this.orderRepo.save(order);

    // 7. 쿠폰 사용 처리
    if (req.couponCode) {
      await this.couponRepo.markUsed(req.couponCode);
    }

    return {
      orderId: order.id,
      totalAmount: order.totalAmount,
      discount: order.discount,
      finalAmount: order.finalAmount,
    };
  }

  async getOrder(orderId: string): Promise<Order | null> {
    return this.orderRepo.findById(orderId);
  }

  async cancelOrder(orderId: string): Promise<void> {
    const order = await this.orderRepo.findById(orderId);
    if (!order) {
      throw ErrOrderNotFound();
    }
    const cancelled = domainCancelOrder(order);
    await this.orderRepo.update(cancelled);
  }

  async getOrdersByUserId(userId: string): Promise<Order[]> {
    return this.orderRepo.findByUserId(userId);
  }
}
