FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

COPY ml/round_06_safe_attention_model/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY ml ./ml

EXPOSE 8008

CMD ["uvicorn", "ml.round_06_safe_attention_model.app:app", "--host", "0.0.0.0", "--port", "8008"]
