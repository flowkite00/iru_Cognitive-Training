import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import importPlugin from 'eslint-plugin-import';
import eslintConfigPrettier from 'eslint-config-prettier';
import pluginQuery from '@tanstack/eslint-plugin-query';
import pluginRouter from '@tanstack/eslint-plugin-router';

export default tseslint.config(
  // 1. 공통 무시 패턴 (tanstack 자동 생성 폴더 포함 권장)
  { ignores: ['dist', 'node_modules', 'public', '.tanstack'] },

  // 2. 기본 추천 설정 (★ 변경점: extends 대신 최상단에 바로 전개)
  js.configs.recommended,
  ...tseslint.configs.recommended,

  // 3. React + TS 설정
  {
    // 검사할 파일 확장자 지정
    files: ['**/*.{ts,tsx}'],
    
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
      parserOptions: {
        // 프로젝트 루트에 실제 존재하는 tsconfig 파일명과 일치해야 함
        project: ['./tsconfig.node.json', './tsconfig.app.json'], 
        tsconfigRootDir: import.meta.dirname,
      },
    },
    
    // 플러그인 등록
    plugins: {
      'react': react,
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
      'import': importPlugin,
    },
    
    // 규칙 정의
    rules: {
      // --- React 기본 규칙 ---
      ...react.configs.recommended.rules,
      ...react.configs['jsx-runtime'].rules, 
      
      // --- React Hooks 규칙 ---
      ...reactHooks.configs.recommended.rules,

      // --- Vite Fast Refresh 규칙 ---
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],

      // --- Import 정렬 ---
      'import/order': [
        'error',
        {
          groups: ['builtin', 'external', 'internal', ['parent', 'sibling'], 'index'],
          pathGroups: [
            { pattern: 'react', group: 'external', position: 'before' },
            { pattern: 'react-dom', group: 'external', position: 'before' },
          ],
          alphabetize: { order: 'asc', caseInsensitive: true },
          'newlines-between': 'always',
        },
      ],

      // --- 커스텀 규칙 ---
      'react/prop-types': 'off',
      '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
      'no-console': ['warn', { allow: ['warn', 'error'] }],
    },
    
    // 설정 (Settings)
    settings: {
      react: { version: 'detect' },
      'import/resolver': {
        // ★ eslint-import-resolver-typescript 패키지 설치 필수 (npm i -D eslint-import-resolver-typescript)
        typescript: {
          alwaysTryTypes: true,
          project: './tsconfig.app.json',
        },
        node: {
          extensions: ['.js', '.jsx', '.ts', '.tsx'],
        },
      },
    },
  },

  // 4. TanStack 전용 추천 규칙
  ...pluginQuery.configs['flat/recommended'],
  ...pluginRouter.configs['flat/recommended'],

  // 5. Prettier 설정 (항상 맨 마지막 - 규칙 충돌 방지)
  eslintConfigPrettier,
);