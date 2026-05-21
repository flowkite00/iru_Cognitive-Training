# DB Dump Guide

`exec/dump.sql`은 시연 및 포팅용 PostgreSQL 덤프 파일입니다.
새 환경에서 데이터베이스를 준비한 뒤 아래 명령으로 복원하면 됩니다.

## 1. Docker PostgreSQL 컨테이너에 복원

서버에서 PostgreSQL이 Docker 컨테이너로 실행 중인 경우:

```bash
cd /home/ubuntu/lru

cat /home/ubuntu/lru/exec/dump.sql | docker exec -i lru-postgres psql \
  -U "$POSTGRES_USER" \
  -d "$POSTGRES_DB"
```

`dump.sql`을 `/home/ubuntu/lru/exec/dump.sql` 위치에 두고 실행합니다.
컨테이너 이름이 다르면 `lru-postgres`를 실제 컨테이너 이름으로 바꿔주세요.

## 2. 로컬 또는 원격 PostgreSQL에 복원

`psql`이 설치되어 있고 DB에 직접 접속할 수 있는 경우:

```bash
psql \
  -h DB_HOST \
  -p 5432 \
  -U DB_USERNAME \
  -d DB_NAME \
  -f exec/dump.sql
```

Windows PowerShell에서는 비밀번호를 환경변수로 지정한 뒤 실행할 수 있습니다.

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

## 3. 복원 확인

복원 후 아래 항목을 확인합니다.

```sql
SELECT COUNT(*) FROM counselor;
SELECT COUNT(*) FROM child;
SELECT COUNT(*) FROM training_session;
```

시연 계정, 아동 정보, 훈련 세션, 문항별 결과, AI 리포트 데이터가 조회되면 정상입니다.

## 4. 주의 사항

- `dump.sql`은 기존 테이블 데이터를 복원하는 용도입니다.
- 복원 대상 DB는 애플리케이션 설정의 `POSTGRES_DB`와 동일해야 합니다.
- 운영 DB에 복원하면 기존 데이터가 변경될 수 있으므로 시연 또는 포팅용 DB에서만 사용합니다.
- DB 계정, 비밀번호, JWT secret 같은 민감 정보는 `dump.sql`이 아니라 `.env` 또는 서버 환경변수로 관리합니다.
