# 인지 훈련 통합 프론트엔드 아키텍처 가이드 (Detailed)

> **맞춤형 인지 훈련 및 통계 서비스** — 안정성과 확장성을 고려한 **FSD (Feature-Sliced Design) 기반 모노레포(Monorepo)** 구조
>
> 💡 **이 문서를 읽는 분들께**
> 이 문서는 프로젝트에 처음 합류하신 분들도 전체 코드가 어떻게 나뉘어 있고, 코드를 작성할 때 어떤 규칙을 지켜야 하는지를 완벽히 이해할 수 있도록 상세히 작성된 실무 가이드입니다. 

---

## 1. 기술 스택 및 구조 (Monorepo Layout)

이 프로젝트는 웹과 플랫폼 전용 앱을 완전히 분리하면서도 핵심 로직을 공유하기 위해 패키지 매니저의 **Workspaces(모노레포)** 기능을 활용합니다.

- **Web (교사)**: React 19 · TypeScript · Vite 7 · TanStack Router · Tailwind CSS v4 · shadcn/ui
- **App (학생)**: React Native (Expo) · Expo Router · NativeWind · React Native Reusables
- **Common (공통)**: TanStack Query · Zustand

### 📁 최상위 디렉토리 (master/)

```text
master/
├── apps/                   # 개별적으로 실행되고 배포되는 어플리케이션들
│   ├── student-app/        # [App] 학생용 네이티브 앱 (Expo)
│   └── teacher-web/        # [Web] 교사용 웹 대시보드 (Vite)
│
├── packages/               # 프로젝트 간 '설정'이나 '순수 타입'을 공유하는 공간
│   ├── shared-types/       # 백엔드 DTO, 공통 API 인터페이스 및 Enum
│   ├── shared-config/      # 전역 Query Keys, 공통 환경 변수, 게임 ID 상수 등
│   └── shared-utils/       # 날짜 계산, 순수 수학 유틸 등 (React 의존성 절대 금지)
│
└── package.json            # 모노레포 루트 워크스페이스
```

---

## 2. 앱/웹 독립적 FSD 아키텍처

웹과 앱은 물리적으로분리되어 있으며, 각 앱(학생 앱, 교사 웹)의 내부 `src/` 디렉토리는 별도의 **FSD (Feature-Sliced Design)** 아키텍처를 가집니다. 

상위 레이어는 하위 레이어만 참조할 수 있는 **단방향 의존성**을 강력하게 유지합니다. 
> 👉 `pages(routes) → widgets → features → entities → shared`

### 💻 2-1. 교사 웹 구조 (`apps/teacher-web/src/`)

```text
teacher-web/src/
├── app/                    # 글로벌 스타일 설정 및 프로바이더
├── routes/                 # TanStack Router 기반 페이지 매핑 라우트
├── pages/                  # 실제 단일 화면 (Route에 직접 연결할 페이지 컴포넌트)
├── widgets/                # 독립적이고 규모가 큰 UI 블록 (ex. 헤더 네비게이션바, 대형 위젯)
├── features/               # [비즈니스 로직 / 데이터 변경 영역] 사용자 액션과 도메인 로직 (Mutation)
│   ├── auth/               # 계정 관리 및 세션 도메인
│   ├── student-mgmt/       # 학생 등록/리스트 관리
│   └── analytics/          # 인지 훈련 통계 데이터 가공 로직
├── entities/               # [데이터 모델 / 순수 조회 영역] 도메인 모델 정의 및 조회 (Query)
│   ├── student/            # 학생 프로필 모델
│   └── statistics/         # 원시 통계 모델
└── shared/                 # [재사용 인프라] 도메인 종속이 없는 공용 요소
    ├── ui/                 # shadcn/ui 기반 컴포넌트, 기본 버튼/입력창
    ├── lib/                # API Client 설정(Axios), 유틸 훅스
    ├── api/                # 최상위 API 에러 타입 등
    └── hooks/              # UI 조작용 커스텀 훅 (useMobile 등)
```

### 📱 2-2. 학생 앱 구조 (`apps/student-app/`)

*학생용 앱은 Expo Router (app 라우팅)를 사용합니다.*

```text
student-app/
├── app/                    # Expo Router 라우트 트리 (ex. app/(main)/index.tsx)
└── src/                    
    ├── widgets/            # 게임 보드 컨테이너 등
    ├── features/           # 미니게임 플레이 로직, 게임 진행 세션 흐름, 인증 
    ├── entities/           # 미니게임 메타데이터, 개인 정보 모델
    └── shared/             # NativeWind 기반 기본 컴포넌트, API Client 설정
```

---

## 3. 슬라이스 (Slice) 내부 패턴 및 코드 규칙

`features`나 `entities` 내부의 각 폴더(도메인)를 **동일한 생김새의 패턴**으로 강제하여 유지보수성을 높입니다.

```text
src/features/{feature-name}/
├── api.ts                  # 해당 슬라이스 전용 서버 통신(단일) 파일
├── types.ts                # 해당 슬라이스 전용 타입/인터페이스 정의
├── index.ts                # Barrel Export (외부에 노출할 항목만 export)
├── model/                  # 상태 및 사이드 이펙트 관리 폴더
│   ├── query.ts            # (선택) React Query (GET/조회 전용 - 주로 entities)
│   ├── mutation.ts         # (선택) React Query (POST/PUT/변경 - 주로 features)
│   └── store.ts            # (선택) Zustand (UI 모달, 전역 모달 등 클라이언트 상태)
└── ui/                     # 해당 모델에 강하게 결합된 컴포넌트
    └── ...
```

### 🌟 API 및 Model (React Query) 작성 가이드 예시

모든 데이터 통신 로직 및 훅 컨벤션은 아래와 같은 역할을 분담합니다.

```tsx
// 1️⃣ api.ts : 순수 비동기 호출만 담당
import { client } from '@/shared/lib/api-client';
import type { StudentData } from './types';

export const studentApi = {
  getStudentList: async (): Promise<StudentData[]> => {
    const { data } = await client.get(`/students`);
    return data;
  }
};
```

```tsx
// 2️⃣ model/query.ts : React Query 훅 포장 (조회 관련)
import { useQuery } from '@tanstack/react-query';
import { studentApi } from '../api';
import { queryKeys } from '@packages/shared-config'; // 공용 설정 패키지 참조

// 반드시 훅 이름에 목적(Query/Mutation)을 명시합니다.
export const useStudentListQuery = () => {
  return useQuery({
    queryKey: queryKeys.student.list(),
    queryFn: studentApi.getStudentList,
  });
};
```

### 📦 배럴 익스포트 (Barrel Export) 캡슐화 규칙

`index.ts`를 사용해 외부(`index.ts` 밖)에서 슬라이스 내부의 세부 경로를 직접 `import`하지 못하게 막습니다.

```tsx
// ✅ 외부(Pages 등)에서의 올바른 import
import { useStudentListQuery, StudentListTable } from '@/features/student-mgmt';

// ❌ 잘못된 방식 (슬라이스 내부를 직접 참조)
import { useStudentListQuery } from '@/features/student-mgmt/model/query';
```

---

## 4. 상태 관리 핵심 원칙

서버 데이터와 클라이언트 UI 데이터를 엄격하게 구분합니다.

| 종류 | 도구 | 관리 대상 | 
|---|---|---|
| **서버 상태** | **TanStack Query** | API 응답 캐싱 유도 (예: 유저 리스트, 통계 내역) |
| **클라이언트 상태** | **Zustand** | UI 제어(모달/사이드바 열림 상태), 인메모리 유저 토큰(`auth-storage`), 시선 추적 실시간 데이터, 게임 내 라이브 점수 등 서버와 동기화될 필요 없는 상태 |

> 🚨 로그인 로그아웃 시나리오 : 로그아웃 발생 시 데이터 변질을 막기 위해 항상 `queryClient.clear()`를 호출해야 합니다.

---

## 5. 네이밍 컨벤션 (Naming Convention)

| 항목 | 컨벤션 | 예시 |
|---|---|---|
| 폴더명 (Slice) | `kebab-case` | `student-mgmt`, `session-flow` |
| 컴포넌트 파일 | `PascalCase.tsx` | `StudentList.tsx`, `PageHeader.tsx` |
| 공용/UI 컴포넌트(shadcn) | `kebab-case.tsx` | `alert-dialog.tsx`, `scroll-area.tsx` |
| 훅 (Hook) | `use` + `CamelCase.ts` | `useAuthStore.ts`, `useStudentMutation.ts` |
| API 및 타입 | 고정 이름 지정 (`api.ts`, `types.ts`, `index.ts`) | **슬라이스 내부 디렉토리를 네임스페이스로 활용합니다.** `StudentApi.ts` (X) -> `api.ts` (O) |

⚠️ 주의: 슬라이스 폴더 이름이 이미 역할을 설명하므로 컴포넌트에 중복 이름을 짓지 않습니다.
- 올바른 예: `features/auth/ui/LoginForm.tsx`
- 나쁜 예: `features/auth/ui/AuthLoginForm.tsx`

---

## 6. 기능 추가 및 개발 시 자가 진단 체크리스트 (Checklist)

개발자가 새로운 기능을 설계할 때 반드시 아래 항목을 점검하세요!

1. [ ] **"이 코드는 어느 레이어 소속인가?"**
   - 데이터 모델인가? -> `entities/`
   - 유저의 액션으로 서버 데이터를 변경(Mutation)하는가? -> `features/`
   - 페이지 뼈대인가? -> `pages/`
   - 남들에게 종속받지 않는 공용 UI 버튼인가? -> `shared/ui/`
2. [ ] **"이 슬라이스는 독립적인가?"**
   - `features` 내부의 폴더끼리 서로 `import`하고 있지 않은가?
   - `entities` 내부의 폴더끼리 직접 참조하고 있지 않은가? (Cross-layering 금지)
3. [ ] **"공용 훅이나 컴포넌트가 `packages/`로 잘못 내보내지지 않았나?"**
   - React 의존성이 강한 UI나 훅은 각 앱의 `shared/`에 넣습니다. `packages/`에는 오직 백엔드 DTO 타입(`shared-types`)이나 순수 함수(`shared-utils`)만 들어갑니다.
4. [ ] **"queryKey 하드코딩이 존재하지 않는가?"**
   - 쿼리 키, 정적 라우팅 패스 등은 오타를 방지하기 위해 모두 `packages/shared-config`의 중앙 집권 상수를 사용하고 있는가.

---

*본 아키텍처를 기반으로 일관성 있고 안정적인 코딩 문화를 함께 만들어갑니다! 🚀*

---

## 7. UI Style Organization

- React Native screen/component files should not grow around long `StyleSheet.create(...)` blocks.
- Put static styles in a sibling `{ComponentName}.styles.ts` file and export `styles`.
- Keep the component file focused on rendering, routing, state, and event handlers.
- Keep dynamic style branching in the component, but keep reusable/static style objects in the styles file.
- Small one-off components can keep local styles only while the style block stays short.
