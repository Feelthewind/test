# backend-nest 아키텍처 가이드

## 전체 그림

이 프로젝트는 **주문 시스템**으로, 3개의 도메인으로 구성됩니다:

```
상품(Product) ─── 주문(Order) ─── 쿠폰(Coupon)
```

핵심 흐름: **사용자가 상품을 선택하고, (선택적으로) 쿠폰을 적용해서 주문한다.**

### 아키텍처: 모듈러 모놀리스 + 이벤트 기반

```
┌─────────────────────────────────────────────────────┐
│                    AppModule                         │
│  ┌─────────────┐ ┌─────────────┐ ┌──────────────┐  │
│  │ ProductModule│ │ CouponModule│ │ OrderModule   │  │
│  │             │ │             │ │              │  │
│  │ Controller  │ │ Controller  │ │ Controller   │  │
│  │ Service     │ │ Service     │ │ Service      │  │
│  │ Repository  │ │ Repository  │ │ Repository   │  │
│  │ Domain      │ │ Domain      │ │ Domain + Saga│  │
│  └──────┬──────┘ └──────┬──────┘ └──────┬───────┘  │
│         │               │               │           │
│         └───── Shared Ports (인터페이스) ──┘           │
└─────────────────────────────────────────────────────┘
```

각 모듈은 **독립적**이고, 서로 직접 참조하지 않습니다. 대신 `shared/port/`에 정의된 **인터페이스**를 통해 소통합니다.

### 각 모듈의 레이어 구조 (4계층)

모든 모듈이 동일한 구조를 따릅니다:

```
product/
├── domain/          ← 비즈니스 규칙 (순수 로직, 프레임워크 의존 없음)
│   ├── product.ts          Product 클래스
│   └── product.errors.ts   도메인 에러
├── application/     ← 유스케이스 조율 (서비스)
│   ├── product.service.ts  비즈니스 흐름 조율
│   └── dto/                입출력 변환
├── infrastructure/  ← DB 연동 (MikroORM)
│   ├── product.entity.ts   DB 스키마 매핑
│   └── product.repo.mikro.ts  Repository 구현체
├── interface/       ← HTTP API (컨트롤러)
│   └── product.controller.ts  REST 엔드포인트
└── port/            ← 의존 역전용 인터페이스
    └── product.repo.interface.ts
```

**의존 방향**: `interface → application → domain` (안쪽으로만 향함)

---

## 패턴 1: AggregateRoot + 도메인 이벤트

### 문제

Order가 생성될 때 "재고 차감, 쿠폰 사용"이 일어나야 합니다. 이걸 어디에 적을까요?

```typescript
// ❌ Service에서 직접 호출 — 로직이 서비스에 흩어짐
class OrderService {
  async placeOrder(...) {
    const order = Order.create(...);
    await this.repo.create(order);
    await this.productService.decreaseStock(...);  // 여기서?
    await this.couponService.useCoupon(...);        // 여기서도?
  }
}
```

OrderService가 **"주문 생성 후 뭘 해야 하는지"**를 전부 알아야 합니다. 나중에 "주문 생성 시 알림 전송"이 추가되면? Service가 점점 비대해집니다.

### 해결

Order가 **"나 생성됐어"라는 이벤트를 남기고**, 누가 처리할지는 Order가 모릅니다:

```typescript
// order/domain/order.ts
class Order extends AggregateRoot {
  static create(id, userId, items, couponCode?) {
    const order = new Order(...);

    // "나 생성됐어" 이벤트만 남김. 누가 처리하는지는 모름
    order.addDomainEvent(new OrderPlacedEvent(order.id, ...));

    return order;
  }
}
```

```typescript
// shared/domain/aggregate-root.ts
abstract class AggregateRoot {
  private domainEvents: DomainEvent[] = [];

  protected addDomainEvent(event) {
    this.domainEvents.push(event);   // 이벤트 쌓아둠
  }

  pullDomainEvents() {
    const events = [...this.domainEvents];
    this.domainEvents = [];          // 꺼내면 비워짐 (한 번만 처리)
    return events;
  }
}
```

```typescript
// OrderService — 이벤트를 꺼내서 발행만 함
async placeOrder(...) {
  const order = Order.create(...);
  await this.repo.create(order);

  const events = order.pullDomainEvents();
  for (const event of events) {
    await this.eventEmitter.emitAsync(event.eventName, event);
    //    ^^^^^^^^^^^^^^^^^ 누가 듣든 OrderService는 모름
  }
}
```

**요점**: 도메인 객체가 "무슨 일이 일어났는지" 기록하고, 서비스가 발행하고, 누가 처리하는지는 분리됩니다.

---

## 패턴 2: Saga 패턴 (보상 트랜잭션)

### 문제

주문 하나에 3개 Aggregate가 관여합니다:

```
Product (재고 차감) → Coupon (사용 처리) → Order (확정)
```

이걸 하나의 DB 트랜잭션으로 묶으면 Aggregate 경계를 위반합니다. 하지만 각각 별도 트랜잭션이면 **중간에 실패했을 때** 어떡하죠?

```
Product 재고 -2 ✅ (커밋됨)
Coupon 사용     ❌ (실패!)
→ 재고는 이미 줄었는데 주문은 안 됨 = 데이터 불일치
```

### 해결: 실패하면 되돌린다 (보상)

```typescript
// order/application/saga/order-placement.saga.ts
async handle(event: OrderPlacedEvent) {
  const decreasedProducts = [];  // "이미 한 일" 기록

  try {
    // ── 정방향 ──
    for (const item of event.items) {
      await this.stockDecreaser.decreaseStock(item.productId, item.quantity);
      decreasedProducts.push(item);  // 성공한 것만 기록
    }

    if (event.couponCode) {
      const percent = await this.couponUser.useCoupon(...);
      await this.applyDiscountAndConfirm(event.orderId, percent);
    } else {
      await this.confirmOrder(event.orderId);
    }

  } catch (error) {
    // ── 역방향 (보상) ── 이미 한 일을 되돌림
    for (const item of decreasedProducts) {
      await this.stockRestorer.restoreStock(item.productId, item.quantity);
    }
    await this.failOrder(event.orderId);  // PENDING → FAILED
    throw error;
  }
}
```

시나리오별 동작:

```
시나리오 1: 전부 성공
  Product -2 ✅ → Coupon 사용 ✅ → Order CONFIRMED ✅

시나리오 2: 쿠폰에서 실패
  Product -2 ✅ → Coupon 사용 ❌
  보상: Product +2 (복원) → Order FAILED

시나리오 3: 두 번째 상품 재고 부족
  Product A -2 ✅ → Product B -5 ❌
  보상: Product A +2 (복원) → Order FAILED
  (B는 차감 안 됐으므로 복원 불필요)
```

---

## 패턴 3: Shared Port (모듈 간 통신)

### 문제

OrderModule이 ProductService를 직접 import하면 **강한 결합**이 생깁니다:

```typescript
// ❌ OrderPlacementSaga가 ProductService를 직접 import
import { ProductService } from "../../product/application/product.service.js";

class OrderPlacementSaga {
  constructor(private productService: ProductService) {}
}
```

OrderModule이 ProductModule의 **내부 구현**을 알게 됩니다.

### 해결: 중간에 "계약서"를 둔다

실생활 비유:

```
식당(Order)이 농장(Product)에서 재료를 받아야 한다.

❌ 나쁜 방법: 식당 직원이 농장에 직접 가서 밭을 갈고 수확한다
   → 농장 내부 구조를 다 알아야 함

✅ 좋은 방법: "재료 주문서(계약서)"를 정의하고, 농장이 이를 따른다
   → 식당은 계약서만 알면 됨. 농장이 바뀌어도 계약서만 지키면 OK
```

이 **"계약서"**가 바로 **Port(인터페이스)**입니다.

### 3단계로 보는 동작 원리

**1단계: 계약서 정의** (`shared/port/`)

어느 모듈에도 속하지 않는 **공유 영역**에 인터페이스를 정의합니다:

```typescript
// shared/port/stock-decreaser.port.ts
export const STOCK_DECREASER = Symbol("STOCK_DECREASER");  // 이름표 (DI 토큰)

export interface StockDecreaser {
  decreaseStock(productId: string, amount: number): Promise<void>;
}
```

**2단계: 구현 등록** (ProductModule)

```typescript
// product/application/product.service.ts
class ProductService implements StockDecreaser {  // ← 계약 이행
  async decreaseStock(productId: string, amount: number): Promise<void> {
    // 실제 DB에서 재고 차감하는 로직
  }
}
```

```typescript
// product/product.module.ts
@Module({
  providers: [
    ProductService,
    {
      provide: STOCK_DECREASER,        // 이 이름표로 요청하면
      useExisting: ProductService,     // ProductService를 제공해라
    },
  ],
  exports: [STOCK_DECREASER],          // 외부 모듈에서 쓸 수 있게 공개
})
```

**3단계: 사용** (OrderModule)

```typescript
// order/application/saga/order-placement.saga.ts
class OrderPlacementSaga {
  constructor(
    @Inject(STOCK_DECREASER) private stockDecreaser: StockDecreaser,
    //      ^^^^^^^^^^^^^^^^         ^^^^^^^^^^^^^^^
    //      이름표로 요청              인터페이스 타입만 앎
  ) {}

  async handle(event) {
    await this.stockDecreaser.decreaseStock(event.productId, event.quantity);
    //   ^^^^^^^^^^^^^^^^^^^ ProductService인지 모름. 그냥 "재고 줄이는 누군가"
  }
}
```

### 의존 방향 비교

```
❌ 직접 의존 (강한 결합)
OrderModule ──────────────▶ ProductModule
             import ProductService

✅ Port를 통한 의존 (느슨한 결합)
OrderModule ──────▶ Shared Port ◀────── ProductModule
           사용(Inject)  인터페이스    구현(implements)
```

### 직접 주입 vs Port 주입

```
직접 주입:    "나는 ProductService를 원한다"  → 구현체에 의존
Port 주입:    "나는 재고를 줄일 수 있는 누군가를 원한다"  → 능력에 의존
```

지금 당장의 동작은 같습니다. 하지만 Port를 쓰면 **Order 모듈이 Product 모듈의 내부를 몰라도 되기 때문에**, 나중에 Product 쪽이 어떻게 바뀌든 Order는 영향을 받지 않습니다.

예를 들어 나중에 Product 모듈을 별도 마이크로서비스로 분리한다면:

```typescript
// 지금: ProductService가 직접 DB에서 재고 차감
class ProductService implements StockDecreaser {
  async decreaseStock(id, amount) {
    await this.em.transactional(...);  // 로컬 DB
  }
}

// 나중에: HTTP 호출로 교체 — OrderModule 코드 변경 없음!
class RemoteProductClient implements StockDecreaser {
  async decreaseStock(id, amount) {
    await fetch(`http://product-service/stock/decrease`, ...);  // 원격 호출
  }
}
```

`provide: STOCK_DECREASER, useClass: RemoteProductClient`로 바꾸기만 하면 됩니다. **Order 코드는 한 줄도 안 바뀝니다.**

### 이 프로젝트의 Port 4개

| Port 이름 | 누가 구현? | 누가 사용? | 하는 일 |
|-----------|-----------|-----------|--------|
| `STOCK_DECREASER` | ProductService | Saga | 재고 차감 |
| `STOCK_RESTORER` | ProductService | Saga | 재고 복원 (보상) |
| `COUPON_USER` | CouponService | Saga | 쿠폰 사용 |
| `PRODUCT_INFO_READER` | ProductService | OrderService | 상품 정보 읽기 |

---

## 패턴 4: Repository 패턴

### 문제

Service가 DB를 직접 다루면:

```typescript
// ❌ Service가 MikroORM API를 직접 사용
class ProductService {
  async getProduct(id: string) {
    return this.em.findOne(ProductSchema, { id });  // MikroORM에 종속
  }
}
```

ORM을 교체하거나 테스트에서 DB 없이 돌리기 어렵습니다.

### 해결

**인터페이스**(Port)와 **구현체**(Adapter)를 분리합니다:

```typescript
// port/product.repo.interface.ts — "무엇을 할 수 있나" (계약)
export interface ProductRepository {
  create(product: Product): Promise<void>;
  findById(id: string): Promise<Product | null>;
  update(product: Product): Promise<void>;
}
```

```typescript
// infrastructure/product.repo.mikro.ts — "어떻게 하나" (구현)
class MikroProductRepository implements ProductRepository {
  constructor(private em: EntityManager) {}

  async findById(id: string) {
    return this.em.findOne(ProductSchema, { id });  // MikroORM 사용
  }
}
```

```typescript
// Service는 인터페이스만 앎
class ProductService {
  constructor(@Inject(PRODUCT_REPOSITORY) private repo: ProductRepository) {}

  async getProduct(id: string) {
    return this.repo.findById(id);  // ORM이 뭔지 모름
  }
}
```

```
Service ──▶ ProductRepository(인터페이스) ◀── MikroProductRepository(구현)
             "findById 해줘"                    "MikroORM으로 할게"
```

---

## 패턴 5: EntitySchema (MikroORM의 매핑 방식)

### 문제

보통 ORM은 도메인 클래스에 데코레이터를 붙입니다:

```typescript
// ❌ 도메인 클래스가 ORM에 종속
@Entity()
class Product {
  @PrimaryKey()
  id: string;

  @Property()
  name: string;
}
```

도메인 모델이 **순수하지 않게** 됩니다 (ORM import 필요).

### 해결

MikroORM의 `EntitySchema`로 **매핑을 별도 파일에** 정의합니다:

```typescript
// domain/product.ts — 순수한 도메인 클래스 (ORM 의존 없음)
class Product extends AggregateRoot {
  constructor(
    public id: string,
    public name: string,
    public price: number,
    public stock: number,
  ) { super(); }
}
```

```typescript
// infrastructure/product.entity.ts — DB 매핑은 여기서
const ProductSchema = new EntitySchema<Product>({
  class: Product,              // 이 클래스를
  tableName: "products",       // 이 테이블에 매핑
  properties: {
    id:    { type: "string", primary: true },
    name:  { type: "string" },
    price: { type: "number", columnType: "integer" },
    stock: { type: "number", columnType: "integer" },
  },
});
```

도메인 클래스는 ORM을 전혀 모릅니다. 인프라 레이어에서 "이 클래스는 이 테이블에 이렇게 저장해"라고 알려줍니다.

---

## 패턴 6: 글로벌 에러 처리 (ExceptionFilter)

### 문제

모든 컨트롤러마다 try-catch를 넣으면 중복 코드가 생깁니다:

```typescript
// ❌ 매 컨트롤러에서 반복
async findOne(id: string) {
  try {
    return await this.service.getProduct(id);
  } catch (e) {
    if (e instanceof AppError) { res.status(404)... }
    if (e instanceof ZodError) { res.status(400)... }
  }
}
```

### 해결

**한 곳에서** 모든 에러를 처리합니다:

```typescript
// shared/filter/app-exception.filter.ts
@Catch()  // 모든 예외를 잡음
class AppExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {

    if (exception instanceof ZodError) {
      // Zod 검증 실패 → 400
      return { code: "VALIDATION_ERROR", message: ... };
    }

    if (exception instanceof AppError) {
      // 도메인 에러 → ERROR_CODES에서 상태 코드 찾기
      const status = ERROR_CODES[exception.code];
      //             { PRODUCT_NOT_FOUND: 404,
      //               OUT_OF_STOCK: 409,
      //               COUPON_EXPIRED: 409, ... }
      return { code: exception.code, message: ... };
    }

    // 나머지 → 500
    return { code: "INTERNAL_ERROR" };
  }
}
```

```typescript
// main.ts에서 한 번만 등록
app.useGlobalFilters(new AppExceptionFilter());
```

이제 컨트롤러는 에러를 신경 쓸 필요 없이 그냥 throw하면 됩니다:

```typescript
// 컨트롤러 — 깔끔
@Get(":id")
async findOne(@Param("id") id: string) {
  return this.productService.getProduct(id);
  // getProduct 내부에서 throw ErrProductNotFound() 하면
  // ExceptionFilter가 자동으로 404 응답을 만들어줌
}
```

---

## 패턴 7: ZodValidationPipe (요청 검증)

### 하는 일

HTTP 요청의 body가 올바른 형태인지 **컨트롤러에 도달하기 전에** 검증합니다:

```typescript
// Zod 스키마 정의
const CreateProductSchema = z.object({
  name:  z.string(),
  price: z.number().int().nonnegative(),
  stock: z.number().int().nonnegative(),
});
```

```typescript
// 컨트롤러에서 사용
@Post()
@UsePipes(new ZodValidationPipe(CreateProductSchema))
async create(@Body() body) {
  // 여기 도달하면 body는 이미 검증된 상태
}
```

```
요청 → ZodValidationPipe → 유효? → Controller
                              └ 무효? → ZodError throw → ExceptionFilter → 400 응답
```

---

## Order 상태 전이도

```
            create()
               │
               ▼
           ┌────────┐
           │PENDING │
           └───┬────┘
          ┌────┴────┐
     confirm()    fail()
          │         │
          ▼         ▼
     ┌─────────┐ ┌──────┐
     │CONFIRMED│ │FAILED│
     └────┬────┘ └──────┘
      cancel()
          │
          ▼
     ┌─────────┐
     │CANCELLED│ ← cancel()은 멱등 (이미 CANCELLED면 무시)
     └─────────┘
```

---

## 전체 요청 흐름 (모든 패턴이 합쳐진 모습)

`POST /orders` 요청이 들어왔을 때:

```
① HTTP 요청 도착
   │
② ZodValidationPipe — body 형태 검증 (패턴 7)
   │
③ OrderController.create() — 요청 전달
   │
④ OrderService.placeOrder()
   ├─ ProductInfoReader(Port)로 상품 정보 조회 (패턴 3)
   ├─ Order.create() — 도메인 로직 + 이벤트 생성 (패턴 1)
   ├─ OrderRepository(Port)로 DB 저장 (패턴 4)
   └─ EventEmitter.emitAsync("order.placed") (패턴 1)
       │
⑤     OrderPlacementSaga.handle() (패턴 2)
       ├─ StockDecreaser(Port)로 재고 차감 (패턴 3)
       ├─ CouponUser(Port)로 쿠폰 사용 (패턴 3)
       ├─ OrderRepository(Port)로 주문 확정 (패턴 4)
       └─ 실패 시: 보상(재고 복원) + 주문 FAILED (패턴 2)
   │
⑥ 응답 반환 (toOrderResponse로 DTO 변환)
   │
   └─ 만약 어디서든 에러 throw →
      AppExceptionFilter가 잡아서 에러 응답 (패턴 6)
```

---

## API 엔드포인트

| 메서드 | 경로 | 설명 | 상태 코드 |
|--------|------|------|-----------|
| POST | `/products` | 상품 생성 | 201 |
| GET | `/products/:id` | 상품 조회 | 200 |
| POST | `/products/:id/decrease-stock` | 재고 차감 | 200 |
| POST | `/coupons` | 쿠폰 생성 | 201 |
| GET | `/coupons?code=X&userId=Y` | 쿠폰 조회 | 200 |
| POST | `/orders` | 주문 생성 | 201 |
| GET | `/orders?userId=Y` | 주문 목록 조회 | 200 |
| GET | `/orders/:id` | 주문 상세 조회 | 200 |
| POST | `/orders/:id/cancel` | 주문 취소 | 204 |

---

## 테스트 구조 (109개)

```
단위 테스트 (프레임워크 불필요)
├── domain/*.test.ts       ← 도메인 모델 스펙 테스트
├── domain/*.prop.test.ts  ← 속성 기반 테스트 (fast-check)
└── saga/*.saga.test.ts    ← 모킹으로 Saga 보상 로직 검증

통합 테스트 (NestJS + DB)
├── application/*.service.test.ts  ← Service + Repository + DB
└── interface/*.api.test.ts        ← HTTP 요청 → 응답 전체 검증

E2E 테스트
└── test/e2e.test.ts  ← 사용자 시나리오 (주문→확인→취소)
```
