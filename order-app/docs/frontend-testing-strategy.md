# Frontend Testing Strategy

AI와 함께 프론트엔드를 개발할 때, 테스트를 먼저 작성하여 자신감과 코드 이해도를 높이는 전략.

## 핵심 원칙

### 1. 프론트엔드 전용 도메인 로직은 없다

이 프로젝트의 모든 비즈니스 로직(금액 계산, 재고 검증, 쿠폰 유효성)은 서버에 있다.
프론트엔드에서 이를 복제하는 건 중복이지 고유 도메인이 아니다.

따라서 **순수 함수 단위 테스트(1단계)는 불필요**하다.

### 2. 커스텀 훅을 미리 만들지 않는다

Orval이 OpenAPI spec으로부터 React Query 훅을 자동 생성한다.
이 위에 커스텀 훅을 감싸는 건 존재하지 않는 컴포넌트를 위한 과잉 추상화다.

상태 관리가 복잡해지면 **그때** 훅을 추출하고 테스트를 붙인다. (YAGNI)

### 3. 테스트 단위 = 페이지, 검증 = UI 변화

```
// ❌ 구현 세부사항 테스트
expect(onAdd).toHaveBeenCalledWith("p-1");

// ✅ 사용자가 보는 결과 테스트
expect(screen.getByText("장바구니 (1)")).toBeInTheDocument();
```

`onAdd` 호출 여부는 사용자가 모르는 내부 구현이다.
사용자 행동의 **결과가 화면에 반영되는지**를 테스트한다.

이를 위해 organism을 격리하지 않고 **페이지 전체를 렌더**한다.
담기 버튼의 결과(장바구니 변경)를 보려면 장바구니도 같이 렌더해야 하기 때문이다.

### 4. Fixture는 서버의 Read API 응답을 공유한다

서버가 read API를 구현하면서 이미 "이 API는 이렇게 응답한다"를 검증하고 있다.
이 응답 fixture를 프론트엔드 MSW mock에서 그대로 사용한다.

```
서버 API 테스트에서 검증된 응답
  ↓ export
shared/fixtures/
  ↓ import
프론트 MSW handler에서 반환
```

**공유하는 것:** API 응답 데이터 (read model)
**공유하지 않는 것:** 도메인 모델, 요청 데이터
**이미 공유되고 있는 것:** OpenAPI spec → Orval → 타입

CQRS를 적용하더라도 이 구조는 유효하다.
read model이 변경되면 서버 API 테스트가 먼저 깨지고, fixture가 갱신되면 프론트 테스트도 따라간다.

## 테스트 2계층 구조

```
┌─────────────────────────────────────────────────────┐
│  컴포넌트 테스트 (vitest + testing-library + msw)    │
│  - 페이지 단위 렌더                                  │
│  - API는 MSW로 mock (shared fixtures 사용)           │
│  - 사용자 행동 → UI 변화 검증                        │
│  - 빠름, CI에서 항상 실행                            │
├─────────────────────────────────────────────────────┤
│  E2E 테스트 (playwright)                             │
│  - 실제 브라우저 + 실제 서버 + 실제 DB               │
│  - 주문 전체 플로우 (정상 + 에러 시나리오)           │
│  - 느림, 배포 전 실행                                │
└─────────────────────────────────────────────────────┘
```

## AI와의 협업 워크플로우

```
1. 내가 테스트 작성   →  "무엇을 원하는지" 정의
2. AI에게 구현 요청   →  "이 테스트 통과하도록 만들어줘"
3. 테스트 실행        →  즉시 맞는지 검증
4. 실패하면           →  AI에게 실패 메시지 보여주기
5. 통과하면           →  다음 테스트 작성
```

테스트가 AI에 대한 **요구사항 명세서** 역할을 한다.
구현 방식에 의존하지 않으므로, AI가 useState든 Zustand든 어떤 방식으로 구현해도 테스트가 통과하면 된다.

## 디렉토리 구조

```
order-app/
├── shared/
│   └── fixtures/           ← 서버/프론트 공유 API 응답 데이터
│       ├── products.ts
│       ├── orders.ts
│       ├── coupons.ts
│       ├── errors.ts
│       └── index.ts
├── backend/
│   ├── vitest.config.ts    ← #shared alias 설정
│   └── src/
│       └── order/
│           └── order.api.test.ts  ← shared fixtures import
├── frontend/
│   ├── vitest.config.ts    ← #shared alias + happy-dom
│   └── src/
│       ├── test/
│       │   ├── setup.ts    ← MSW 서버 시작/종료
│       │   ├── server.ts   ← MSW 서버 인스턴스
│       │   ├── handlers.ts ← shared fixtures로 기본 핸들러
│       │   └── render.tsx  ← QueryClientProvider 래퍼
│       └── pages/
│           ├── OrderPage.tsx       ← 구현 대상
│           └── OrderPage.test.tsx  ← 테스트 먼저 작성
```

## E2E 테스트 시나리오

### 정상 플로우
- 상품을 골라서 주문한다
- 쿠폰을 적용해서 할인된 금액으로 주문한다
- 주문 내역을 확인한다
- 주문을 취소한다

### 에러 플로우
- 재고 부족이면 에러가 보인다
- 존재하지 않는 쿠폰이면 에러가 보인다
- 이미 사용된 쿠폰이면 에러가 보인다

각 시나리오는 백엔드 `order.service.test.ts`와 1:1 대응된다.

## 기술 스택

| 도구 | 용도 |
|------|------|
| vitest | 테스트 러너 |
| @testing-library/react | 컴포넌트 렌더 + 쿼리 |
| @testing-library/user-event | 사용자 인터랙션 시뮬레이션 |
| happy-dom | 브라우저 환경 시뮬레이션 |
| msw | API mock (서비스 워커) |
| shadcn/ui | UI 컴포넌트 (테스트 대상 아님) |
| playwright | E2E 테스트 (추후 추가) |
