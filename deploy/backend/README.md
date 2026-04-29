# Backend Deployment

This deployment setup assumes the following production topology:

- Spring Boot backend runs on EC2 as a Docker Compose service.
- PostgreSQL and Redis run on the same EC2 host with Docker Compose.
- GitLab Runner runs on the same EC2 host and deploys the backend directly.

## Files

- `docker-compose.prod.yml`: starts Spring Boot, PostgreSQL, and Redis.
- `.gitlab-ci.yml`: GitLab CI pipeline for test and deploy.

## Deployment flow

1. GitLab receives a push.
2. GitLab Runner checks out the repository on EC2.
3. Runner runs backend tests.
4. Runner builds the Spring Boot jar.
5. Runner copies the jar to `/home/ubuntu/lru/app.jar`.
6. Runner builds the backend runtime image with FFmpeg installed.
7. Runner recreates only the `lru-app` container with Docker Compose.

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

Start the backend stack:

```bash
docker compose --env-file .env -f docker-compose.prod.yml up -d
```

Restart only the Spring Boot app without touching PostgreSQL or Redis data:

```bash
docker rm -f lru-app
docker compose --env-file .env -f docker-compose.prod.yml build app
docker compose --env-file .env -f docker-compose.prod.yml up -d app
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
gitlab-runner ALL=(ALL) NOPASSWD: /bin/cp, /bin/chown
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
