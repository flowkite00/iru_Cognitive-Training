# Backend Deployment

This deployment setup assumes the following production topology:

- Spring Boot backend runs on EC2 as a Docker Compose service.
- PostgreSQL and Redis run on the same EC2 host with Docker Compose.
- Nginx can serve the teacher consent web page over self-signed HTTPS by EC2 IP.
- GitLab Runner runs on the same EC2 host and deploys the backend directly.

## Files

- `docker-compose.prod.yml`: starts Spring Boot, PostgreSQL, and Redis.
- `nginx/self-signed.conf`: Nginx config for self-signed HTTPS by EC2 IP.
- `.gitlab-ci.yml`: GitLab CI pipeline for test and deploy.

## Deployment flow

1. GitLab receives a push.
2. GitLab Runner checks out the repository on EC2.
3. Runner runs backend tests.
4. Runner builds the Spring Boot jar.
5. Runner builds `frontend/apps/teacher-web`.
6. Runner copies the React build output to `/home/ubuntu/lru/web`.
7. Runner copies the jar to `/home/ubuntu/lru/app.jar`.
8. Runner builds the backend runtime image with FFmpeg installed.
9. Runner recreates only the `lru-app` container with Docker Compose.

## EC2 bootstrap

Create the deployment directory:

```bash
sudo mkdir -p /home/ubuntu/lru
sudo chown -R ubuntu:ubuntu /home/ubuntu/lru
cd /home/ubuntu/lru
```

Copy these files into the directory:

- `docker-compose.prod.yml`
- `Dockerfile.prod`
- `.env`
- `nginx/self-signed.conf`

Start the backend stack:

```bash
docker compose --env-file .env -f docker-compose.prod.yml up -d
```

## Teacher web with self-signed HTTPS

This setup can expose the teacher consent page at:

```text
https://EC2_PUBLIC_IP
```

Because this uses a self-signed certificate, browsers will show a security
warning. This gives encrypted HTTPS transport, but it is not a publicly trusted
certificate.

Create the certificate once on the EC2 host:

```bash
cd /home/ubuntu/lru
mkdir -p nginx/ssl web
EC2_PUBLIC_IP=3.34.xxx.xxx
openssl req -x509 -nodes -days 365 -newkey rsa:2048 \
  -keyout nginx/ssl/selfsigned.key \
  -out nginx/ssl/selfsigned.crt \
  -subj "/CN=$EC2_PUBLIC_IP" \
  -addext "subjectAltName=IP:$EC2_PUBLIC_IP"
```

Start or restart Nginx:

```bash
docker compose --env-file .env -f docker-compose.prod.yml --profile web up -d nginx
```

The GitLab deploy job builds `frontend/apps/teacher-web` and copies the `dist`
contents into `/home/ubuntu/lru/web`.

Restart only the Spring Boot app without touching PostgreSQL or Redis data:

```bash
docker rm -f lru-app
docker compose --env-file .env -f docker-compose.prod.yml build app
docker compose --env-file .env -f docker-compose.prod.yml up -d app
```

The deploy job keeps the server `.env` file. It only inserts or overwrites an
LLM-related value when the matching GitLab CI variable is set. Set these GitLab
CI/CD variables when the backend should call the GPU LLM server:

```env
AI_LLM_ENABLED=true
AI_LLM_BASE_URL=http://<GPU_SERVER_PRIVATE_IP>:8000/v1
AI_LLM_API_KEY=<same value as LRU_LLM_API_KEY on the GPU wrapper>
AI_LLM_MODEL=lru-qwen3-4b-lora
AI_LLM_TIMEOUT_SECONDS=30
AI_LLM_MAX_TOKENS=1800
AI_LLM_ASSISTANT_MAX_TOKENS=1800
AI_LLM_REPORT_GAME_METRIC_LIMIT=8
AI_LLM_REPORT_FACT_LIMIT=8
AI_LLM_CONTEXT_GAME_METRIC_LIMIT=8
AI_REPORT_REFRESH_FALLBACK_ON_READ=true
LANGFUSE_JUDGE_MAX_TOKENS=1800
```

If a GitLab variable is not set, the existing value in `/home/ubuntu/lru/.env`
is preserved. The deploy job does not create production secrets by itself.

After deployment, verify the running container:

```bash
docker exec lru-app printenv | grep -E 'AI_LLM_ENABLED|AI_LLM_BASE_URL|AI_LLM_MODEL|AI_LLM_TIMEOUT_SECONDS|AI_LLM_MAX_TOKENS|AI_LLM_REPORT_GAME_METRIC_LIMIT|AI_LLM_REPORT_FACT_LIMIT|AI_LLM_ASSISTANT_MAX_TOKENS|AI_LLM_CONTEXT_GAME_METRIC_LIMIT|AI_REPORT_REFRESH_FALLBACK_ON_READ|LANGFUSE_JUDGE_MAX_TOKENS'
```

## GitLab Runner bootstrap

Install GitLab Runner on the EC2 host and register it with the `shell` executor.
Use a tag that matches `.gitlab-ci.yml`, for example `ec2-shell`.

Allow the runner user to deploy without an interactive password:

```bash
sudo visudo
```

Add:

```bash
gitlab-runner ALL=(ALL) NOPASSWD: /bin/cp, /bin/chown, /bin/mkdir
```

Make sure the GitLab Runner user can run Docker commands, for example by adding it
to the `docker` group and starting a new runner session.

This project deploys on pushes to `develop`. Adjust `.gitlab-ci.yml` if you want a
different deployment branch.

## Important

- Keep `.env` only on EC2.
- Do not commit production secrets.
- Do not use `docker compose down -v` on the production host unless you intend to
  delete PostgreSQL and Redis volumes.
