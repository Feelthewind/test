# TypeScript Parameter Properties

## Parameter Properties란?

생성자 매개변수 앞에 접근 제어자(`public`, `private`, `protected`, `readonly`)를 붙이면
TypeScript가 자동으로 프로퍼티 선언과 할당을 해준다.

```typescript
// 축약형
class DomainError extends Error {
  constructor(message: string, public code: string) {
    super(message);
  }
}

// 위 코드는 아래와 동일
class DomainError extends Error {
  code: string;

  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}
```

## 부모 클래스에 이미 있는 프로퍼티

`message`는 `Error` 클래스에 이미 정의되어 있으므로 `public`을 붙일 필요가 없다.
`super(message)` 호출 시 `Error`가 내부적으로 `this.message = message`를 처리한다.

`public`을 붙이면 동작은 하지만 같은 값을 두 번 할당하게 되어 불필요한 중복이 된다.

## readonly

생성 이후 값 변경을 막는다.

```typescript
class DomainError extends Error {
  constructor(message: string, public readonly code: string) {
    super(message);
  }
}

const err = new DomainError("not found", "NOT_FOUND");
err.code = "CHANGED"; // ❌ 컴파일 에러
```

## 접근 제어자 기본값

접근 제어자를 생략하면 기본값은 `public`이다.

- `readonly code: string` → `public readonly code: string`
- `code: string` → `public code: string`
- `private readonly`를 원하면 명시적으로 둘 다 써야 한다

## private 사용 시점

클래스 내부에서만 사용하고 외부 접근을 막을 때 사용한다.
API 키, 내부 의존성 등 외부에 노출할 필요 없는 것들에 적합하다.

```typescript
class UserService {
  constructor(
    private readonly userRepo: UserRepository,
    private readonly logger: Logger,
  ) {}

  findUser(id: string) {
    this.logger.info(`finding user ${id}`);
    return this.userRepo.findById(id);
  }
}

const service = new UserService(repo, logger);
service.findUser("1");    // ✅ 가능
service.userRepo;         // ❌ 외부 접근 불가
```
