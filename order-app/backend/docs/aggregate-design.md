# Aggregate 설계 분석

## Aggregate란?

Aggregate는 **하나의 단위로 취급되는 도메인 객체의 묶음**이다.
핵심 역할은 **일관성 경계(Consistency Boundary)** 를 정의하는 것이다.

Aggregate인지 판단하는 두 가지 기준:

1. **독립적인 라이프사이클** — 다른 것 없이도 혼자 생성/수정/삭제될 수 있는가?
2. **자체 불변식** — 자기 규칙을 스스로 지키는가?

---

## 현재 도메인의 Aggregate 경계

### Product Aggregate

```
Product (Aggregate Root)
├── id
├── name
├── price
└── stock
```

**독립적인 라이프사이클:**

| 행위 | Order 필요? |
|------|------------|
| 관리자가 상품을 등록한다 | 불필요 |
| 재고를 입고한다 | 불필요 |
| 상품을 단종한다 | 불필요 |

**자체 불변식:**

- `stock >= 0` → `decreaseStock()`에서 스스로 검증

---

### Coupon Aggregate

```
Coupon (Aggregate Root)
├── id
├── code
├── userId
├── percent
├── expiresAt
└── used
```

**독립적인 라이프사이클:**

| 행위 | Order 필요? |
|------|------------|
| 마케팅팀이 쿠폰을 발급한다 | 불필요 |
| 만료일을 연장한다 | 불필요 |
| 쿠폰을 회수한다 | 불필요 |

**자체 불변식:**

- `만료된 쿠폰은 사용 불가` → `validate()`에서 스스로 검증
- `이미 사용된 쿠폰은 재사용 불가` → `validate()`에서 스스로 검증

---

### Order Aggregate

```
Order (Aggregate Root)
├── id
├── userId
├── items: OrderItem[]   ← Value Object (Order 내부에 종속)
│   ├── productId
│   ├── name
│   ├── price
│   └── quantity
├── totalAmount
├── discount
├── finalAmount
├── status
└── createdAt
```

**독립적인 라이프사이클:**

| 행위 | Product/Coupon 필요? |
|------|---------------------|
| 고객이 주문한다 | 정보는 참조하지만 소유하지 않음 |
| 주문을 취소한다 | 불필요 |
| 주문 내역을 조회한다 | 불필요 |

**자체 불변식:**

- `주문 항목 >= 1개` → `create()`에서 스스로 검증
- `0 <= discount <= 100` → `applyDiscount()`에서 스스로 검증
- `finalAmount = floor(totalAmount × (1 - discount/100))` → 계산 로직 내재

---

### OrderItem은 왜 별도 Aggregate가 아닌가?

```
OrderItem
  생성: Order 없이 OrderItem만 만든다?    → 의미 없음
  삭제: Order는 두고 OrderItem만 삭제?    → Order의 불변식이 깨짐
```

OrderItem은 **Order 없이는 존재 의미가 없다.**
따라서 독립 Aggregate가 아니라 Order Aggregate 내부의 Value Object이다.

---

### 한 줄 기준

> **"혼자 태어나고, 혼자 변하고, 혼자 죽을 수 있으며, 자기 규칙은 자기가 지킨다"**
> → 별도의 Aggregate

Product, Coupon, Order 세 개 모두 이 조건을 만족하므로 각각 독립 Aggregate이다.

---

## 현재 문제: 트랜잭션 경계 위반

`OrderService.placeOrder()`가 하나의 트랜잭션에서 3개 Aggregate를 동시에 수정한다.

```typescript
txManager.transactional(async () => {
  Product.decreaseStock()   // Aggregate 1 수정
  Coupon.use()              // Aggregate 2 수정
  Order.create()            // Aggregate 3 수정
})
```

DDD 원칙: **하나의 트랜잭션에서는 하나의 Aggregate만 수정한다.**

이를 위반하면:
- 동시성 문제: 서로 다른 Aggregate에 대한 Lock 경합, deadlock 위험 증가
- 확장성: 마이크로서비스 분리 시 분산 트랜잭션이 필요해짐
- 결합도: OrderService가 Product와 Coupon의 내부 동작까지 알아야 함

해결 방향은 **Domain Event + Eventual Consistency** 또는 **Saga 패턴**이다.

---

## DB에서의 Aggregate 저장 전략

### 핵심 원칙: 1 Aggregate = 1 저장 단위

Aggregate를 올바르게 설계하면, DB에서는 **Aggregate Root 단위로 읽고 쓴다.**
내부 Value Object는 Aggregate 안에 내장하고, 다른 Aggregate는 ID로만 참조한다.

이 원칙은 DB 종류와 무관하다.

| DDD 개념 | MongoDB | PostgreSQL |
|----------|---------|------------|
| Aggregate | Document | Row |
| 내부 Value Object | Embedded Document | `jsonb` 컬럼 |
| 다른 Aggregate 참조 | ID 필드 | ID 컬럼 (FK 없이) |
| 1 Aggregate 수정 | 1 Document 원자적 수정 | 1 Row UPDATE |

---

### MongoDB 저장 형태

#### products 컬렉션

```json
{
  "_id": "product-1",
  "name": "MacBook Pro",
  "price": 2500000,
  "stock": 50
}
```

#### coupons 컬렉션

```json
{
  "_id": "coupon-1",
  "code": "WELCOME10",
  "userId": "user-1",
  "percent": 10,
  "expiresAt": ISODate("2026-12-31"),
  "used": false
}
```

#### orders 컬렉션

OrderItem은 Order Aggregate의 Value Object이므로 **내장(embed)** 한다.

```json
{
  "_id": "order-1",
  "userId": "user-1",
  "items": [
    {
      "productId": "product-1",
      "name": "MacBook Pro",
      "price": 2500000,
      "quantity": 1
    },
    {
      "productId": "product-2",
      "name": "AirPods Pro",
      "price": 350000,
      "quantity": 2
    }
  ],
  "totalAmount": 3200000,
  "discount": 10,
  "finalAmount": 2880000,
  "status": "CONFIRMED",
  "createdAt": ISODate("2026-02-17T09:00:00Z")
}
```

핵심 포인트:

- **`items`는 별도 컬렉션이 아니라 내장 배열이다.**
  OrderItem은 Order 없이 존재할 수 없는 Value Object이므로 같은 Document에 포함한다.
  이렇게 하면 Order를 조회할 때 `items`도 한 번의 읽기로 함께 가져온다.

- **`productId`는 ID만 저장한다. Product Document를 참조(`$lookup`)하지 않는다.**
  Product는 별도 Aggregate이므로 `$ref`나 `$lookup`으로 조인하지 않는다.
  `name`, `price`는 주문 시점의 스냅샷을 복사해두는 것이다.
  나중에 Product의 가격이 바뀌어도 이미 만들어진 Order에는 영향이 없다.

---

### PostgreSQL 저장 형태

#### products 테이블

```sql
CREATE TABLE products (
  id    TEXT PRIMARY KEY,
  name  TEXT NOT NULL,
  price INTEGER NOT NULL,
  stock INTEGER NOT NULL
);
```

#### coupons 테이블

```sql
CREATE TABLE coupons (
  id         TEXT PRIMARY KEY,
  code       TEXT NOT NULL,
  user_id    TEXT NOT NULL,
  percent    INTEGER NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used       BOOLEAN NOT NULL DEFAULT FALSE
);
```

#### orders 테이블 — `jsonb`로 Value Object 내장

```sql
CREATE TABLE orders (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL,
  items        JSONB NOT NULL,   -- ← Value Object를 jsonb로 내장
  total_amount INTEGER NOT NULL,
  discount     INTEGER NOT NULL,
  final_amount INTEGER NOT NULL,
  status       TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL
);
```

저장되는 `items` 컬럼의 값:

```json
[
  { "productId": "product-1", "name": "MacBook Pro", "price": 2500000, "quantity": 1 },
  { "productId": "product-2", "name": "AirPods Pro", "price": 350000, "quantity": 2 }
]
```

#### 왜 `order_items` 테이블로 정규화하지 않는가?

별도 테이블로 분리하면 OrderItem을 **Order를 거치지 않고 직접 수정**할 수 있게 된다.

```sql
-- 별도 테이블이면 이런 게 가능해져 버림
UPDATE order_items SET quantity = 0 WHERE order_id = 'order-1';
-- → Order의 totalAmount, finalAmount 불변식이 깨지지만 DB가 막지 않음
```

`jsonb`로 내장하면 **반드시 Order 전체를 읽고, Order를 통해서만 items를 수정**하게 된다.
Aggregate Root를 통한 접근이 저장 구조에 의해 자연스럽게 강제된다.

| | `jsonb` 내장 | `order_items` 별도 테이블 |
|--|--|--|
| Aggregate 경계 | 저장 구조가 강제 | 애플리케이션 레벨에서만 강제 |
| 읽기 | 1 SELECT | JOIN 필요 |
| 쓰기 | Order 통째로 UPDATE | items만 따로 INSERT/UPDATE 가능 (위험) |
| 개별 item 쿼리 | `jsonb` 연산자 필요 | SQL로 자유롭게 가능 |

현재 프로젝트의 `items: { type: "json" }` 설계는 DDD 관점에서 올바른 선택이다.

---

### 안티패턴

#### 1. Value Object를 별도 컬렉션/테이블로 분리

```
// MongoDB: order_items 컬렉션을 따로 만듦
orders: { _id, userId, status, ... }
order_items: { _id, orderId, productId, name, price, quantity }

// PostgreSQL: order_items 테이블을 따로 만듦
SELECT * FROM orders o JOIN order_items oi ON o.id = oi.order_id;
```

Aggregate 경계를 깨뜨린다.
Order를 조회할 때마다 조인이 필요하고,
OrderItem만 독립적으로 수정될 수 있어 Order의 불변식이 깨질 위험이 있다.

#### 2. 다른 Aggregate를 내장

```json
// 잘못된 예: Product 전체를 Order 안에 내장
{
  "_id": "order-1",
  "products": [
    { "_id": "product-1", "name": "MacBook", "price": 2500000, "stock": 50 }
  ]
}
```

Product는 독립 Aggregate이다. Order 안에 넣으면:
- Product의 stock을 수정하려면 Order를 통해야 한다
- 같은 Product가 여러 Order에 내장되면 데이터 불일치가 발생한다

#### 3. Aggregate 간 DB 조인 (`$lookup` / `JOIN`)

```javascript
// MongoDB
db.orders.aggregate([
  { $lookup: { from: "products", localField: "items.productId", foreignField: "_id", as: "products" } }
])
```

```sql
-- PostgreSQL
SELECT * FROM orders o
JOIN products p ON p.id = ANY(
  SELECT jsonb_array_elements(o.items)->>'productId'
);
```

Aggregate 경계를 쿼리 시점에 무너뜨리는 것이다.
Order가 필요한 Product 정보는 이미 `items` 안에 스냅샷으로 존재한다.

---

### 저장 구조 정리

```
┌─ orders (1 Row/Document = 1 Aggregate) ──────────────────┐
│                                                          │
│  { id, userId, status, ...                               │
│    items: [                                              │
│      { productId, name, price, quantity }  ←── 내장 (VO) │
│    ]                                                     │
│  }                                                       │
│           │                                              │
│           │ productId (ID 참조만, JOIN/LOOKUP 하지 않음)   │
│           ▼                                              │
│  products (별도 Aggregate, 별도 테이블/컬렉션)             │
│  { id, name, price, stock }                              │
│                                                          │
│  coupons (별도 Aggregate, 별도 테이블/컬렉션)              │
│  { id, code, userId, percent, ... }                      │
└──────────────────────────────────────────────────────────┘
```

- Aggregate 내부 객체 → **내장 (embed / jsonb)**
- Aggregate 간 참조 → **ID만 저장**
- Aggregate 단위로 읽고 쓴다 → DB의 원자적 연산 단위와 일치

---

## DDD를 적용하면 JOIN과 트랜잭션이 필요 없는가?

### 쓰기(Command): 대부분 필요 없다

Aggregate를 올바르게 설계하면, **하나의 쓰기 작업 = 하나의 Aggregate 수정**이다.

```
주문 취소:
  Order.cancel()             → orders 테이블 1 row UPDATE
  → JOIN 필요 없음
  → 단일 row 수정이므로 multi-row 트랜잭션 불필요

재고 입고:
  Product.increaseStock(100) → products 테이블 1 row UPDATE
  → JOIN 필요 없음
  → 단일 row 수정이므로 multi-row 트랜잭션 불필요

쿠폰 사용:
  Coupon.use()               → coupons 테이블 1 row UPDATE
  → JOIN 필요 없음
  → 단일 row 수정이므로 multi-row 트랜잭션 불필요
```

**1 Aggregate = 1 Row/Document이므로, 단일 row 수정은 DB가 원자적으로 보장한다.**
별도의 트랜잭션 관리가 필요 없다.

### 그러면 여러 Aggregate를 걸치는 작업은?

`placeOrder()`처럼 Product 재고 감소 + Coupon 사용 + Order 생성이 동시에 필요한 경우,
DDD에서는 **Domain Event + Eventual Consistency**로 해결한다.

```
1. OrderService
   └─ Order.create(status: PENDING)     → orders 1 row INSERT (트랜잭션 1)
   └─ 도메인 이벤트 발행: OrderPlaced

2. ProductEventHandler (OrderPlaced 수신)
   └─ Product.decreaseStock()           → products 1 row UPDATE (트랜잭션 2)
   └─ 실패 시: StockReservationFailed 발행

3. CouponEventHandler (OrderPlaced 수신)
   └─ Coupon.use()                      → coupons 1 row UPDATE (트랜잭션 3)
   └─ 실패 시: CouponUseFailed 발행

4. OrderConfirmHandler (모두 성공 시)
   └─ Order.confirm()                   → orders 1 row UPDATE (트랜잭션 4)
```

각 단계가 **독립적인 트랜잭션**이며, 각각 1 Aggregate만 수정한다.
따라서 **multi-row 트랜잭션이 필요 없다.**

### 읽기(Query): 조인이 필요할 수 있다

쓰기와 달리, 읽기에서는 여러 Aggregate의 데이터를 조합해서 보여줘야 할 때가 있다.

```
예: "주문 목록 + 각 상품의 현재 재고"를 한 화면에 보여줘야 할 때
```

이때 선택지는 두 가지이다:

#### 방법 1: 애플리케이션 레벨 조합

```typescript
const order = await orderRepo.findById(orderId);
const products = await productRepo.findByIds(
  order.items.map(i => i.productId)
);
// 애플리케이션에서 조합
```

각 Aggregate를 별도로 조회한 후 애플리케이션 코드에서 조합한다.
Aggregate 경계를 존중하며, 간단한 경우에 적합하다.

#### 방법 2: CQRS (Command Query Responsibility Segregation)

쓰기 모델(Aggregate)과 읽기 모델(Read Model)을 분리한다.

```
쓰기: Aggregate 단위로 저장 (orders, products, coupons 테이블)
읽기: 조회 전용 뷰/테이블 (order_summary_view)
```

```sql
-- 읽기 전용 뷰: Aggregate 경계와 무관하게 자유롭게 JOIN
CREATE VIEW order_summary_view AS
SELECT o.id, o.status, p.name, p.stock
FROM orders o, jsonb_array_elements(o.items) item
JOIN products p ON p.id = item->>'productId';
```

읽기 모델은 Aggregate 경계의 제약을 받지 않는다.
조회 성능이 중요한 복잡한 화면에 적합하다.

### 정리

```
┌──────────────────────────────────────────────────────────────┐
│                                                              │
│  쓰기(Command)                                               │
│  ─────────────                                               │
│  1 Aggregate = 1 Row/Document                                │
│  → 단일 row 수정은 DB가 원자적 보장                             │
│  → multi-row 트랜잭션 불필요                                   │
│  → JOIN 불필요                                                │
│  → 여러 Aggregate 걸치는 작업은 Domain Event로 분리             │
│                                                              │
│  읽기(Query)                                                  │
│  ──────────                                                   │
│  → 간단한 경우: 애플리케이션 레벨 조합                           │
│  → 복잡한 경우: CQRS로 읽기 전용 모델 분리 (JOIN 자유)           │
│                                                              │
└──────────────────────────────────────────────────────────────┘
```

DDD에서 Aggregate를 올바르게 설계하면:
- **쓰기 시 JOIN이 필요 없다** — Aggregate 내부 데이터는 내장, 외부는 ID 참조
- **쓰기 시 multi-row 트랜잭션이 필요 없다** — 1 Aggregate = 1 저장 단위
- **읽기 시에는 필요할 수 있다** — CQRS로 별도의 읽기 모델을 만들어 해결
