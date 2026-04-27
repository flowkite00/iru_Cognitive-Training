# Coding Agent Instructions — Frontend (Integrated Cognitive Training Platform)

## Project Overview

Custom cognitive training and statistics service platform. It consists of a Web application for Teachers and a native App for Students, sharing core logic through a Monorepo workspace.
- **Web (Teacher)**: React 19, TypeScript, Vite 7, TanStack Router, Tailwind CSS v4, shadcn/ui
- **App (Student)**: React Native (Expo), Expo Router, NativeWind, React Native Reusables
- **Common**: TanStack Query, Zustand

---

## Architecture: Monorepo & Feature-Sliced Design (FSD)

The project uses package manager Workspaces (Monorepo) to separate the web and app environments while sharing common configs and types. 

### Monorepo Layout
```text
master/
├── apps/
│   ├── student-app/        # [App] Expo-based Native App for Students
│   └── teacher-web/        # [Web] Vite-based Web Dashboard for Teachers
│
├── packages/               # Shared logic without React dependencies
│   ├── shared-types/       # Backend DTOs, common API interfaces, Enums
│   ├── shared-config/      # Global Query Keys, environment variables, game IDs
│   └── shared-utils/       # Date calculations, math utils, etc.
```

### FSD Layer Purposes

Each app (`apps/teacher-web/src/` and `apps/student-app/src/`) strictly follows the FSD architecture with **one-way dependency**:
`app → pages(routes) → widgets → features → entities → shared`

| Layer | Purpose | Example |
|-------|---------|---------|
| `app/` | Global app setup, providers (e.g., QueryClientProvider), routing config, global styles | `app/main.tsx`, `app/providers.tsx` |
| `shared/` | UI primitives, api client, utils, hooks | `shared/ui/button.tsx`, `shared/lib/api-client.ts` |
| `entities/` | Domain data models + read queries | `entities/student/`, `entities/statistics/` |
| `features/` | User actions, business logic, mutations | `features/auth/`, `features/student-mgmt/` |
| `widgets/` | Large composite UI blocks | `widgets/header-nav/`, `widgets/game-board/` |
| `pages/` | Route-level page components (Web) | `pages/DashboardPage.tsx` |
| `routes/` (or `app/`) | File-based routes | `routes/index.tsx` |

### Slice internal structure

Every feature and entity follows this layout to ensure consistency:

```text
{slice}/
├── api.ts          # API calls (single file, not folder)
├── types.ts        # Type definitions (single file, not folder)
├── index.ts        # Barrel export (REQUIRED)
├── model/          # Hooks + stores
│   ├── query.ts    # React Query GET/Read hooks (mainly entities)
│   ├── mutation.ts # React Query POST/PUT hooks (mainly features)
│   └── store.ts    # Zustand client state (e.g., UI modals)
└── ui/             # Components (PascalCase)
```

---

## Anti-Patterns (Negative Prompts for AI)

> **Important**: Instruct AI coding agents to strictly avoid these patterns to prevent hallucinations or outdated practices.

- **"Do not use Redux or Context API for state management. Strictly use Zustand for client state."**
- **"Do not use standard CSS, CSS Modules, or Styled-components. Strictly use Tailwind CSS v4."**
- **"Do not use old React Query syntax. Strictly use TanStack Query v5 with Object syntax (e.g., `useQuery({ queryKey: [...], queryFn: ... })`)."**

---

## Critical Rules

### Imports

1. **External imports go through barrel exports** (`index.ts`):
   ```tsx
   // ✅
   import { useStudentListQuery, StudentListTable } from '@/features/student-mgmt';

   // ❌ Direct internal path from outside
   import { useStudentListQuery } from '@/features/student-mgmt/model/query';
   ```

2. **No Cross-layering in the same layer**:
   - Folders inside `features/` cannot import from each other.
   - Folders inside `entities/` cannot import from each other.

3. **Shared packages usage**:
   - React-dependent UI or hooks go into each app's `shared/` directory.
   - Only backend DTOs (`shared-types`), constants (`shared-config`), and pure functions (`shared-utils`) go into `packages/`.

### Naming

| Type | Convention | Example |
|------|-----------|---------|
| Slice folders | kebab-case | `student-mgmt`, `session-flow` |
| Component files | PascalCase.tsx | `StudentList.tsx`, `PageHeader.tsx` |
| shadcn/ui files | kebab-case.tsx | `alert-dialog.tsx` |
| Hook files | camelCase + `use` prefix | `useAuthStore.ts`, `useStudentMutation.ts` |
| API / Type files | fixed names | `api.ts`, `types.ts`, `index.ts` |

**No folder-name prefix duplication** in UI files. Use the slice folder as the namespace:
```
features/auth/ui/LoginForm.tsx       ✅
features/auth/ui/AuthLoginForm.tsx   ❌
```

---

## Patterns

### API calls

```tsx
// 1️⃣ api.ts : Pure async calls
import { client } from '@/shared/lib/api-client';
import type { StudentData } from './types';

export const studentApi = {
  getStudentList: async (): Promise<StudentData[]> => {
    const { data } = await client.get(`/students`);
    return data;
  }
};
```

### React Query hooks (Server State)

> **Note**: We strictly use **TanStack Query v5**. Always use the **Object syntax** for query configurations.

```tsx
// 2️⃣ model/query.ts : React Query hook wrapper
import { useQuery } from '@tanstack/react-query';
import { studentApi } from '../api';
import { queryKeys } from '@packages/shared-config';

export const useStudentListQuery = () => {
  return useQuery({
    queryKey: queryKeys.student.list(),
    queryFn: studentApi.getStudentList,
  });
};
```
*Note: Always use centralized query keys from `packages/shared-config` to prevent typos.*

### State Management Separation

- **Server State (TanStack Query)**: API response caching (e.g., user lists, stats).
- **Client State (Zustand)**: UI control (modals, sidebars), in-memory tokens (`auth-storage`), real-time eye-tracking data, in-game live scores.
- **On Logout**: Always call `queryClient.clear()` to prevent data leakage between users.

---

## Adding a New Feature — Checklist

1. **"Which layer does this belong to?"**
   - Data model / Read-only? → `entities/`
   - User action / Server data mutation? → `features/`
   - Page skeleton? → `pages/`
   - Generic UI component? → `shared/ui/`
2. **"Is this slice independent?"**
   - Are there any `import` statements pointing to another folder in the same layer? (Must be NO)
3. **"Are shared elements placed correctly?"**
   - No React dependencies in `packages/`.
4. **"Are query keys hardcoded?"**
   - Use `packages/shared-config` instead.
5. Create slice directory -> `types.ts`, `api.ts`, `model/`, `ui/` -> `index.ts` barrel export.

---

## UI Style Organization

- For React Native screens or large components, move static `StyleSheet.create(...)` definitions into a sibling `{ComponentName}.styles.ts` file.
- Component files should focus on rendering, routing, state, and event handlers. Import styles with `import { styles } from './{ComponentName}.styles';`.
- Keep dynamic style decisions in the component, but keep reusable/static style objects in the styles file.
- Very small components may keep local styles only when the style block remains short and easy to scan.
