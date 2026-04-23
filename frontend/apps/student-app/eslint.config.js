import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import importPlugin from "eslint-plugin-import";
import eslintConfigPrettier from "eslint-config-prettier";
import pluginQuery from "@tanstack/eslint-plugin-query";

export default tseslint.config(
  // 1. 공통 무시 패턴 (iOS/Android 빌드 폴더 추가)
  { ignores: ["node_modules", ".expo", "dist", "ios", "android", ".tanstack"] },

  // 2. 기본 추천 설정
  js.configs.recommended,
  ...tseslint.configs.recommended,

  // 3. React Native + TS 설정
  {
    files: ["**/*.{ts,tsx}"],

    languageOptions: {
      ecmaVersion: 2020,
      // 브라우저 대신 공통/Node 환경 사용 (RN은 자체적으로 전역 변수를 관리함)
      globals: {
        ...globals.es2021,
        ...globals.node,
        __DEV__: true, // React Native에서 자주 쓰는 전역 변수
      },
      parserOptions: {
        // RN은 보통 단일 tsconfig.json을 사용합니다.
        project: ["./tsconfig.json"],
        tsconfigRootDir: import.meta.dirname,
      },
    },

    plugins: {
      react: react,
      "react-hooks": reactHooks,
      import: importPlugin,
    },

    rules: {
      // --- React 기본 규칙 ---
      ...react.configs.recommended.rules,
      ...react.configs["jsx-runtime"].rules,

      // --- React Hooks 규칙 ---
      ...reactHooks.configs.recommended.rules,

      // --- Import 정렬 ---
      "import/order": [
        "error",
        {
          groups: [
            "builtin",
            "external",
            "internal",
            ["parent", "sibling"],
            "index",
          ],
          pathGroups: [
            { pattern: "react", group: "external", position: "before" },
            { pattern: "react-native", group: "external", position: "before" }, // RN 추가
          ],
          alphabetize: { order: "asc", caseInsensitive: true },
          "newlines-between": "always",
        },
      ],

      // --- 커스텀 규칙 ---
      "react/prop-types": "off",
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_" },
      ],
      "no-console": ["warn", { allow: ["warn", "error"] }],
    },

    settings: {
      react: { version: "detect" },
      "import/resolver": {
        typescript: {
          alwaysTryTypes: true,
          project: "./tsconfig.json", // 경로 수정
        },
        node: {
          extensions: [".js", ".jsx", ".ts", ".tsx"],
        },
      },
    },
  },

  // 4. TanStack Query 설정 (Router는 제외함)
  ...pluginQuery.configs["flat/recommended"],

  // 5. Prettier 설정
  eslintConfigPrettier,
);
