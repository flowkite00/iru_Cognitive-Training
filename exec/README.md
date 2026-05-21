# 이로운 포팅 매뉴얼

## 1. 프로젝트 개요

이로운은 AI 기반 아동 인지 통합 관리 플랫폼입니다. 아동은 태블릿 앱에서 게임형 인지 훈련을 수행하고, 상담사는 웹 대시보드에서 훈련 배정, 회차별 결과, 누적 통계, AI 리포트, E-AI 상담 도우미를 확인합니다.

주요 구성은 다음과 같습니다.

| 구분 | 경로 | 설명 |
| --- | --- | --- |
| Backend | `backend/lru` | Spring Boot API 서버 |
| Teacher Web | `frontend/apps/teacher-web` | 상담사용 React 웹 |
| Student App | `frontend/apps/student-app` | 아동용 Expo/React Native 앱 |
| Deploy | `deploy/backend` | 운영 Docker Compose, Nginx 설정 |
| ML | `ml/qwen3_awq_server` | 온프레미스 LLM 서버 관련 자료 |

## 2. 개발 및 배포 환경

### Backend

| 항목 | 값 |
| --- | --- |
| Java | 17 |
| Framework | Spring Boot 4.0.5 |
| Build Tool | Maven Wrapper |
| DB | PostgreSQL 16 |
| Cache | Redis 7.4 |
| Runtime Image | `eclipse-temurin:17-jre` |
| 기타 | FFmpeg 필요 |

### Frontend

| 항목 | Teacher Web | Student App |
| --- | --- | --- |
| Runtime | Node.js 20 이상 권장 | Node.js 20 이상 권장 |
| Framework | React 19, Vite 8 | Expo 54, React Native 0.81 |
| Build | `npm run build` | `npm run android:build` |

### Infra

| 항목 | 값 |
| --- | --- |
| WAS | Spring Boot embedded server, port `8080` |
| Web Server | Nginx 1.27-alpine |
| HTTPS | Let's Encrypt 인증서 사용 |
| Container | Docker Compose |
| 배포 경로 | `/home/ubuntu/lru` |
| 서비스 도메인 | `https://k14s201.p.ssafy.io` |

## 3. Backend 빌드 및 실행

### 로컬 빌드

```bash
cd backend/lru
chmod +x mvnw
./mvnw clean package
```

Windows에서는 다음 명령을 사용할 수 있습니다.

```powershell
cd backend/lru
.\mvnw.cmd clean package
```

빌드 결과물은 `backend/lru/target/*.jar`에 생성됩니다.

### 로컬 실행

PostgreSQL과 Redis가 먼저 실행되어 있어야 합니다.

```bash
cd backend/lru
./mvnw spring-boot:run
```

API 기본 경로는 다음과 같습니다.

```text
http://localhost:8080/api/v1
```

## 4. Teacher Web 빌드 및 실행

### 로컬 실행

```bash
cd frontend/apps/teacher-web
npm install
npm run dev
```

기본 개발 서버는 Vite 설정에 따라 실행됩니다.

```text
http://localhost:5173
```

개발 서버에서 백엔드 프록시 대상은 `VITE_PROXY_API_TARGET`로 지정할 수 있습니다.

```env
VITE_PROXY_API_TARGET=http://localhost:8080
```

### 운영 빌드

```bash
cd frontend/apps/teacher-web
npm install --no-audit --no-fund
npm run build
```

빌드 결과물은 `frontend/apps/teacher-web/dist`에 생성됩니다.

운영 서버에서는 이 결과물을 `/home/ubuntu/lru/web`으로 복사하여 Nginx가 정적 파일로 제공합니다.

## 5. Student App 빌드 및 실행

### 개발 실행

```bash
cd frontend/apps/student-app
npm install
npm run start
```

Android 디바이스 또는 에뮬레이터 실행:

```bash
npm run android
```

### Android Debug APK 빌드

```bash
cd frontend/apps/student-app
npm install
npm run android:build
```

APK는 Android Gradle 빌드 결과 경로에 생성됩니다.

```text
frontend/apps/student-app/android/app/build/outputs/apk/debug
```

## 6. 운영 배포 방법

운영 배포는 `/home/ubuntu/lru` 경로에서 Docker Compose로 실행합니다.

### 6.1 배포 디렉터리 생성

```bash
sudo mkdir -p /home/ubuntu/lru
sudo chown -R ubuntu:ubuntu /home/ubuntu/lru
cd /home/ubuntu/lru
```

### 6.2 필요한 파일 배치

다음 파일을 `/home/ubuntu/lru`에 배치합니다.

```text
docker-compose.prod.yml
Dockerfile.prod
.env
app.jar
web/
nginx/self-signed.conf
```

원본 위치는 다음과 같습니다.

```text
deploy/backend/docker-compose.prod.yml
deploy/backend/Dockerfile.prod
deploy/backend/nginx/self-signed.conf
```

### 6.3 컨테이너 실행

Backend, PostgreSQL, Redis 실행:

```bash
docker compose --env-file .env -f docker-compose.prod.yml up -d
```

Nginx까지 포함해 실행:

```bash
docker compose --env-file .env -f docker-compose.prod.yml --profile web up -d
```

Backend만 재배포:

```bash
docker compose --env-file .env -f docker-compose.prod.yml build app
docker rm -f lru-app || true
docker compose --env-file .env -f docker-compose.prod.yml up -d app
docker exec lru-nginx nginx -s reload || true
```

## 7. 운영 환경변수

운영 환경변수 예시는 `exec/.env.example`을 참고합니다. 실제 운영값은 GitLab에 커밋하지 않고, 서버의 `/home/ubuntu/lru/.env`에만 보관합니다.

주요 환경변수는 다음과 같습니다.

| 변수명 | 설명 |
| --- | --- |
| `POSTGRES_DB` | PostgreSQL DB 이름 |
| `POSTGRES_USER` | PostgreSQL 사용자 |
| `POSTGRES_PASSWORD` | PostgreSQL 비밀번호 |
| `REDIS_PASSWORD` | Redis 비밀번호 |
| `JWT_SECRET` | JWT 서명 키 |
| `AI_LLM_ENABLED` | LLM 기능 사용 여부 |
| `AI_LLM_BASE_URL` | LLM 서버 OpenAI-compatible API base URL |
| `AI_LLM_API_KEY` | LLM 서버 API key |
| `AI_LLM_MODEL` | LLM 모델명 |
| `AI_REPORT_REFRESH_FALLBACK_ON_READ` | fallback 리포트 조회 시 LLM 재생성 여부 |
| `AWS_ACCESS_KEY_ID` | S3 접근 키 |
| `AWS_SECRET_ACCESS_KEY` | S3 secret key |
| `AWS_S3_BUCKET` | S3 버킷명 |
| `GMS_KEY` | GMS TTS/Judge API key |

운영 안정성을 위해 시연 환경에서는 다음 설정을 권장합니다.

```env
AI_REPORT_REFRESH_FALLBACK_ON_READ=false
```

이 값이 `true`이면 DB에 fallback AI 리포트가 있을 때 조회 중 LLM 재생성을 시도하여 응답이 느려질 수 있습니다.

## 8. DB 덤프 및 복원

최신 DB 덤프 파일은 `exec/dump.sql` 이름으로 제출합니다. 실제 파일 생성 방법은 `exec/db-dump-guide.md`에 정리되어 있습니다.

### 운영 서버 Docker 컨테이너 기준 덤프

```bash
cd /home/ubuntu/lru
set -a
source .env
set +a

docker exec -t lru-postgres pg_dump \
  -U "$POSTGRES_USER" \
  -d "$POSTGRES_DB" \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  > dump.sql
```

생성한 파일을 GitLab 프로젝트의 `exec/dump.sql`로 업로드합니다.

### 복원

```bash
cd /home/ubuntu/lru
set -a
source .env
set +a

cat dump.sql | docker exec -i lru-postgres psql \
  -U "$POSTGRES_USER" \
  -d "$POSTGRES_DB"
```

주의: 실제 아동 개인정보가 포함된 경우 제출 전 반드시 시연용 데이터만 남기거나 개인정보를 마스킹합니다.

## 9. 외부 서비스

### LLM 서버

| 항목 | 값 |
| --- | --- |
| 용도 | 상담사용 AI 리포트, E-AI 상담 도우미 |
| API 형태 | OpenAI-compatible `/v1/chat/completions` |
| 모델 | `lru-qwen3-4b-lora` |
| 설정 변수 | `AI_LLM_*` |

LLM 서버가 응답하지 않거나 502를 반환하면 AI 리포트 API가 지연될 수 있습니다. 이 경우 Backend 로그에서 `AiLlmReportClient`, Nginx 로그에서 `upstream timed out`을 확인합니다.

### GMS TTS

| 항목 | 값 |
| --- | --- |
| 용도 | 아동용 게임 음성 안내 및 문제 음성 생성 |
| 설정 변수 | `GMS_KEY`, `GMS_TTS_URL`, `GMS_TTS_MODEL`, `GMS_TTS_VOICE` |

### AWS S3

| 항목 | 값 |
| --- | --- |
| 용도 | 문제 이미지, 음성 등 에셋 저장 |
| 설정 변수 | `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `AWS_S3_BUCKET` |

### Langfuse

| 항목 | 값 |
| --- | --- |
| 용도 | LLM 관측, 평가 로그 |
| 설정 변수 | `LANGFUSE_*` |
| 기본값 | 비활성화 |

## 10. Nginx 설정

운영 Nginx 설정은 `deploy/backend/nginx/self-signed.conf`에 있습니다. 현재 설정은 다음 역할을 합니다.

- HTTP `80` 요청을 HTTPS로 리다이렉트
- `/api/` 요청을 Spring Boot 컨테이너 `lru-app:8080`으로 프록시
- 그 외 요청은 React SPA를 위해 `/index.html`로 fallback
- HTTPS 인증서는 Let's Encrypt 경로를 사용

## 11. CI/CD

`.gitlab-ci.yml`은 다음 흐름으로 동작합니다.

1. `backend/lru` Maven 테스트 실행
2. `backend/lru` Maven package 생성
3. `frontend/apps/teacher-web` 빌드
4. 빌드된 정적 파일을 `/home/ubuntu/lru/web`에 복사
5. Backend jar를 `/home/ubuntu/lru/app.jar`에 복사
6. Docker Compose로 `lru-app` 재빌드 및 재시작
7. Nginx reload

배포 브랜치는 현재 `develop`입니다.

## 12. 시연 시나리오

상세 시연 흐름은 `exec/demo-scenario.md`를 참고합니다.

요약 흐름:

1. 상담사 로그인
2. 아동 목록에서 시연 아동 선택
3. 훈련 내역 또는 캘린더에서 완료 날짜 선택
4. 일자 데이터 화면에서 문항별 집중도와 반응속도 확인
5. 문항별 풀이 결과 확인
6. AI 분석 결과 확인
7. 메인 대시보드에서 영역별 오각형 차트 확인
8. 누적 통계 확인
9. E-AI 상담 도우미 질문
10. 다음 숙제 훈련 배정

## 13. 트러블슈팅

### AI 리포트 API가 504로 실패하는 경우

증상:

```text
GET /api/v1/counselor/children/{childId}/ai-analysis/latest 504
Nginx: upstream timed out while reading response header from upstream
Backend: AiLlmReportClient elapsedMs=120000, status=502
```

원인:

- Backend가 LLM 서버 응답을 기다리는 중 Nginx timeout 발생
- 최신 훈련 세션에 `live_llm` 리포트가 없어 fallback refresh가 발생
- LLM 서버가 과부하 또는 오류 상태

확인:

```sql
SELECT
  ai_report_id,
  training_session_id,
  status,
  report_version,
  prompt_version,
  model_provider,
  model_name,
  raw_response_json ->> 'source' AS root_source,
  raw_response_json -> 'report' ->> 'source' AS report_source,
  created_at,
  updated_at
FROM public.training_session_ai_reports
WHERE training_session_id = <훈련세션ID>
ORDER BY created_at DESC;
```

대응:

```env
AI_REPORT_REFRESH_FALLBACK_ON_READ=false
```

설정 후 Backend 컨테이너를 재시작합니다.

```bash
docker compose --env-file .env -f docker-compose.prod.yml up -d app
```

### 정적 파일 CSS가 최신 빌드로 보이지 않는 경우

확인:

```bash
curl -k https://k14s201.p.ssafy.io/assets/<css-file>.css | grep "dashboard-content--round"
```

대응:

- `frontend/apps/teacher-web` 재빌드
- `/home/ubuntu/lru/web` 기존 파일 삭제 후 `dist` 재복사
- 브라우저 강력 새로고침 또는 캐시 삭제
- Nginx 컨테이너 reload

### DB 볼륨 삭제 주의

운영 서버에서 아래 명령은 PostgreSQL 데이터를 삭제할 수 있으므로 사용하지 않습니다.

```bash
docker compose down -v
```

