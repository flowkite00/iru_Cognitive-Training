# DB 덤프 생성 및 복원 가이드

최신 DB 덤프 파일은 `exec/dump.sql` 이름으로 제출합니다. 실제 운영 DB에는 개인정보가 포함될 수 있으므로 제출 전 시연용 데이터만 남기거나 민감 정보를 마스킹해야 합니다.

## 1. Docker 운영 서버에서 덤프 만들기

운영 서버 접속 후 `/home/ubuntu/lru`에서 실행합니다.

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

생성 확인:

```bash
ls -lh dump.sql
head -n 20 dump.sql
```

그 다음 `dump.sql`을 GitLab 프로젝트의 `exec/dump.sql` 위치에 업로드합니다.

## 2. 원격 PostgreSQL에 직접 접속해서 덤프 만들기

로컬 PC에 `pg_dump`가 설치되어 있고 DB 접속이 가능한 경우:

```bash
PGPASSWORD='DB_PASSWORD' pg_dump \
  -h DB_HOST \
  -p 5432 \
  -U DB_USERNAME \
  -d DB_NAME \
  --clean \
  --if-exists \
  --no-owner \
  --no-privileges \
  -f exec/dump.sql
```

Windows PowerShell에서는 다음처럼 실행합니다.

```powershell
$env:PGPASSWORD="DB_PASSWORD"
pg_dump `
  -h DB_HOST `
  -p 5432 `
  -U DB_USERNAME `
  -d DB_NAME `
  --clean `
  --if-exists `
  --no-owner `
  --no-privileges `
  -f exec/dump.sql
Remove-Item Env:PGPASSWORD
```

## 3. Docker PostgreSQL 컨테이너에 복원하기

```bash
cd /home/ubuntu/lru
set -a
source .env
set +a

cat dump.sql | docker exec -i lru-postgres psql \
  -U "$POSTGRES_USER" \
  -d "$POSTGRES_DB"
```

## 4. 로컬 PostgreSQL에 복원하기

```bash
PGPASSWORD='DB_PASSWORD' psql \
  -h DB_HOST \
  -p 5432 \
  -U DB_USERNAME \
  -d DB_NAME \
  -f exec/dump.sql
```

Windows PowerShell:

```powershell
$env:PGPASSWORD="DB_PASSWORD"
psql `
  -h DB_HOST `
  -p 5432 `
  -U DB_USERNAME `
  -d DB_NAME `
  -f exec/dump.sql
Remove-Item Env:PGPASSWORD
```

## 5. 제출 전 확인 체크리스트

- [ ] `exec/dump.sql` 파일이 존재한다.
- [ ] 실제 아동 이름, 전화번호 등 개인정보가 필요 이상 포함되지 않았다.
- [ ] 시연에 필요한 상담사 계정, 아동, 훈련 세션, AI 리포트 데이터가 포함되어 있다.
- [ ] `psql -f exec/dump.sql`로 복원 가능한 형식이다.
- [ ] DB 비밀번호, AWS 키, JWT secret 같은 secret이 dump 또는 문서에 노출되지 않았다.

