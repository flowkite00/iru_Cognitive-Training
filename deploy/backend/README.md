# Backend Deployment

This deployment setup assumes the following production topology:

- Spring Boot backend runs on EC2 as a `systemd` service.
- PostgreSQL and Redis run on the same EC2 host with Docker Compose.
- Jenkins copies the built jar directly to EC2 and restarts the backend service.

## Files

- `docker-compose.prod.yml`: starts PostgreSQL and Redis only.
- `application-prod.env.example`: template for backend runtime secrets.
- `lru-backend.service`: example `systemd` unit for the backend service.

## Deployment flow

1. GitLab receives a push to `develop`.
2. Jenkins checks out the repository and runs backend tests.
3. Jenkins builds the Spring Boot jar.
4. Jenkins copies the jar to EC2 with `scp`.
5. Jenkins restarts `lru-backend` on EC2 with `systemctl`.

## EC2 bootstrap

Create the deployment directory:

```bash
sudo mkdir -p /home/ec2-user/lru
sudo chown -R ec2-user:ec2-user /home/ec2-user/lru
cd /home/ec2-user/lru
```

Copy these files into the directory:

- `docker-compose.prod.yml`
- `.env`
- `application-prod.env`
- `lru-backend.service`

Start PostgreSQL and Redis:

```bash
docker compose --env-file .env -f docker-compose.prod.yml up -d
```

Install the service file:

```bash
sudo cp lru-backend.service /etc/systemd/system/lru-backend.service
sudo systemctl daemon-reload
sudo systemctl enable lru-backend
sudo systemctl start lru-backend
```

## Important

- Keep `.env` and `application-prod.env` only on EC2.
- Do not commit production secrets.
- Make sure Java 17 is installed on the EC2 host.
