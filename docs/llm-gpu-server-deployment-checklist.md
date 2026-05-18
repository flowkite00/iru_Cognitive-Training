# GPU 서버 기반 LLM 실전 배포 체크리스트

이 문서는 **EC2에 DB와 Spring 백엔드가 이미 올라가 있고**, 별도 **GPU 서버에서 Qwen LLM을 실행**하는 구성을 기준으로 한다.

최종 목표 흐름:

```text
프론트
→ EC2 Spring 백엔드
→ EC2 DB 조회
→ Spring이 AI snapshot 생성
→ GPU 서버 FastAPI wrapper
→ GPU 서버 vLLM/Qwen3-4B-AWQ
→ Spring
→ 프론트
```

## 0. 현재 프로젝트 기준

- LLM FastAPI wrapper 위치: `ml/qwen3_awq_server`
- 추천 모델: `Qwen/Qwen3-4B-AWQ`
- Spring LLM 설정 prefix: `AI_LLM_*`
- Spring이 기대하는 LLM API:

```text
GET  /health
GET  /v1/models
POST /v1/chat/completions
```

GPU 서버 권장 구성:

```text
vLLM
  - 127.0.0.1:8001
  - 실제 Qwen 모델 추론

FastAPI wrapper
  - 0.0.0.0:8000
  - Spring 백엔드가 호출
  - 내부적으로 vLLM 호출
```

## 1. GPU 서버 준비

### 1.1 GPU 확인

```bash
nvidia-smi
```

체크:

- [ ] NVIDIA GPU가 보인다.
- [ ] Driver/CUDA 정보가 보인다.
- [ ] GPU 메모리 사용량이 과도하지 않다.

### 1.2 기본 패키지 설치

Ubuntu 기준:

```bash
sudo apt update
sudo apt install -y python3.12-venv python3-pip git curl
```

체크:

- [ ] `python3 --version` 확인
- [ ] `pip --version` 확인
- [ ] `git --version` 확인

### 1.3 프로젝트 배포

```bash
git clone <YOUR_REPO_URL>
cd S14P31S201
```

또는 배포 산출물을 복사한다.

체크:

- [ ] `ml/qwen3_awq_server` 디렉터리가 GPU 서버에 존재한다.
- [ ] `ml/qwen3_awq_server/requirements.txt` 존재
- [ ] `ml/qwen3_awq_server/requirements-vllm.txt` 존재
- [ ] `ml/qwen3_awq_server/app.py` 존재

## 2. vLLM 설치

```bash
cd S14P31S201

python3 -m venv .venv-vllm
source .venv-vllm/bin/activate

pip install --upgrade pip
pip install -r ml/qwen3_awq_server/requirements-vllm.txt
```

체크:

- [ ] `.venv-vllm` 생성됨
- [ ] `vllm` 설치 완료
- [ ] `vllm --help` 실행 가능

## 3. vLLM 실행

### 3.1 기본 실행

```bash
source .venv-vllm/bin/activate

export VLLM_API_KEY="vllm-internal-secret"

vllm serve Qwen/Qwen3-4B-AWQ \
  --host 127.0.0.1 \
  --port 8001 \
  --api-key "$VLLM_API_KEY" \
  --max-model-len 8192 \
  --gpu-memory-utilization 0.90 \
  --enable-reasoning \
  --reasoning-parser deepseek_r1
```

체크:

- [ ] 모델 다운로드가 시작된다.
- [ ] 모델 로딩이 완료된다.
- [ ] `127.0.0.1:8001`에서 vLLM이 뜬다.
- [ ] `8001`은 외부에 공개하지 않는다.

### 3.2 OOM 발생 시 조정

GPU 메모리 부족이 나면 순서대로 조정한다.

- [ ] `--max-model-len 8192` → `4096`
- [ ] `--gpu-memory-utilization 0.90` → `0.80`
- [ ] Spring `AI_LLM_MAX_TOKENS=1800` → `512`
- [ ] reasoning 옵션 제거 검토

예시:

```bash
vllm serve Qwen/Qwen3-4B-AWQ \
  --host 127.0.0.1 \
  --port 8001 \
  --api-key "$VLLM_API_KEY" \
  --max-model-len 4096 \
  --gpu-memory-utilization 0.80
```

## 4. FastAPI wrapper 설치

새 터미널에서:

```bash
cd S14P31S201

python3 -m venv .venv-llm
source .venv-llm/bin/activate

pip install -r ml/qwen3_awq_server/requirements.txt
```

체크:

- [ ] `.venv-llm` 생성됨
- [ ] `fastapi`, `uvicorn`, `httpx` 설치됨

## 5. FastAPI wrapper 실행

```bash
export LRU_LLM_BACKEND=vllm_proxy
export LRU_LLM_MODEL=Qwen/Qwen3-4B-AWQ
export LRU_LLM_API_KEY="backend-to-llm-secret"
export LRU_LLM_VLLM_BASE_URL=http://127.0.0.1:8001/v1
export LRU_LLM_VLLM_API_KEY="vllm-internal-secret"
export LRU_LLM_REQUEST_TIMEOUT_SECONDS=120
export LRU_LLM_STRIP_THINKING=true

uvicorn ml.qwen3_awq_server.app:app --host 0.0.0.0 --port 8000
```

체크:

- [ ] wrapper가 `0.0.0.0:8000`에서 실행된다.
- [ ] vLLM은 wrapper 내부에서만 호출된다.
- [ ] `LRU_LLM_API_KEY`와 `LRU_LLM_VLLM_API_KEY`는 서로 다른 값으로 둔다.

## 6. GPU 서버 로컬 검증

### 6.1 Health check

```bash
curl http://127.0.0.1:8000/health
```

기대:

```json
{
  "ok": true,
  "backend": "vllm_proxy",
  "model": "Qwen/Qwen3-4B-AWQ"
}
```

체크:

- [ ] `ok: true`
- [ ] `backend: vllm_proxy`
- [ ] 모델명이 맞다.

### 6.2 Models endpoint

```bash
curl -H "Authorization: Bearer backend-to-llm-secret" \
  http://127.0.0.1:8000/v1/models
```

체크:

- [ ] 200 응답
- [ ] `Qwen/Qwen3-4B-AWQ` 표시
- [ ] Authorization 없이 호출하면 401이 난다.

### 6.3 Chat completions

```bash
curl -s http://127.0.0.1:8000/v1/chat/completions \
  -H "Authorization: Bearer backend-to-llm-secret" \
  -H "Content-Type: application/json" \
  -d '{"model":"Qwen/Qwen3-4B-AWQ","messages":[{"role":"user","content":"안녕. JSON으로 짧게 답해줘."}],"max_tokens":128,"temperature":0.2}'
```

체크:

- [ ] 200 응답
- [ ] `choices[0].message.content`가 존재한다.
- [ ] GPU 사용량이 `nvidia-smi`에서 증가한다.

## 7. GPU 서버 네트워크 보안

GPU 서버 inbound 규칙:

```text
TCP 8000: EC2 백엔드 서버 private IP 또는 백엔드 보안그룹만 허용
TCP 22: 관리자 IP만 허용
TCP 8001: 열지 않음
```

체크:

- [ ] `8000`이 `0.0.0.0/0`에 열려 있지 않다.
- [ ] `8001`이 외부에 열려 있지 않다.
- [ ] SSH는 관리자 IP만 허용한다.
- [ ] EC2 백엔드와 GPU 서버는 가능하면 같은 VPC/private network로 통신한다.

UFW를 사용할 경우:

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow from <BACKEND_PRIVATE_IP_OR_CIDR> to any port 8000 proto tcp
sudo ufw allow from <ADMIN_IP>/32 to any port 22 proto tcp
sudo ufw enable
```

## 8. EC2 백엔드 설정

EC2 백엔드의 환경 변수:

```env
AI_LLM_ENABLED=true
AI_LLM_BASE_URL=http://GPU_SERVER_PRIVATE_IP:8000/v1
AI_LLM_API_KEY=backend-to-llm-secret
AI_LLM_MODEL=Qwen/Qwen3-4B-AWQ
AI_LLM_TIMEOUT_SECONDS=60
AI_LLM_TEMPERATURE=0.2
AI_LLM_MAX_TOKENS=1800
```

체크:

- [ ] `AI_LLM_ENABLED=true`
- [ ] `AI_LLM_BASE_URL`이 GPU 서버 wrapper의 `/v1` 주소다.
- [ ] `AI_LLM_API_KEY`가 GPU 서버의 `LRU_LLM_API_KEY`와 같다.
- [ ] `AI_LLM_MODEL=Qwen/Qwen3-4B-AWQ`
- [ ] 백엔드 재시작 완료

## 9. EC2 백엔드에서 GPU 서버 접근 확인

EC2 백엔드 서버에서:

```bash
curl -H "Authorization: Bearer backend-to-llm-secret" \
  http://GPU_SERVER_PRIVATE_IP:8000/v1/models
```

체크:

- [ ] EC2 백엔드 서버에서 200 응답
- [ ] 보안그룹/방화벽 문제 없음
- [ ] API key 정상

실패 시 확인:

- [ ] GPU 서버 wrapper가 실행 중인가?
- [ ] GPU 서버 inbound `8000`이 백엔드에서 접근 가능하게 열려 있는가?
- [ ] `AI_LLM_API_KEY`와 `LRU_LLM_API_KEY`가 일치하는가?
- [ ] private IP를 쓰고 있는가?

## 10. Spring API 검증

상담사 access token을 준비한 뒤 EC2 백엔드에서 확인:

```bash
curl http://localhost:8080/api/v1/counselor/children/1/ai-analysis/latest \
  -H "Authorization: Bearer <COUNSELOR_ACCESS_TOKEN>"
```

체크:

- [ ] 백엔드 API가 200 응답
- [ ] 응답에 AI report 데이터가 포함된다.
- [ ] 백엔드 로그에 LLM 호출 실패가 없다.
- [ ] LLM 실패 시 fallback이 동작한다.

## 11. 프론트 설정

프론트가 EC2 백엔드를 보도록 설정한다.

`frontend/apps/teacher-web/.env.local` 예시:

```env
VITE_API_BASE_URL=/api/v1
VITE_PROXY_API_TARGET=http://EC2_BACKEND_HOST:8080
VITE_USE_MOCK_AI=false
```

체크:

- [ ] `VITE_USE_MOCK_AI=false`
- [ ] 프론트 재시작
- [ ] 로그인 성공
- [ ] 아동 목록 조회 성공
- [ ] AI 분석 화면에서 mock이 아닌 실제 백엔드 응답 확인

## 12. 전체 검증 순서

순서대로 체크한다.

- [ ] GPU 서버 `nvidia-smi` 정상
- [ ] vLLM `127.0.0.1:8001` 정상
- [ ] FastAPI wrapper `/health` 정상
- [ ] FastAPI wrapper `/v1/models` 인증 정상
- [ ] FastAPI wrapper `/v1/chat/completions` 정상
- [ ] EC2 백엔드에서 `http://GPU_SERVER_PRIVATE_IP:8000/v1/models` 접근 성공
- [ ] EC2 백엔드 `AI_LLM_ENABLED=true`
- [ ] Spring AI 분석 API 호출 성공
- [ ] 프론트 `VITE_USE_MOCK_AI=false`
- [ ] 프론트에서 실제 AI 분석 결과 확인

## 13. 문제 위치 판별표

| 증상 | 의심 위치 | 확인 |
| --- | --- | --- |
| `/v1/models` 401 | API key 불일치 | `AI_LLM_API_KEY`, `LRU_LLM_API_KEY` |
| `/v1/models` timeout | 보안그룹/방화벽 | GPU inbound 8000, private IP |
| `/v1/chat/completions` 502 | wrapper → vLLM 실패 | `LRU_LLM_VLLM_BASE_URL`, vLLM 로그 |
| vLLM OOM | GPU 메모리 부족 | `--max-model-len`, `max_tokens` 조정 |
| Spring API 실패 | 백엔드 env/인증/DB | Spring 로그, access token |
| 프론트만 실패 | Vite proxy/CORS/token | `.env.local`, Network tab |

## 14. systemd 운영 전환

수동 실행이 성공하면 systemd로 전환한다.

추천 서비스:

```text
lru-vllm.service
lru-llm-wrapper.service
```

환경 파일:

```text
/etc/lru-llm/vllm.env
/etc/lru-llm/wrapper.env
```

권한:

```bash
sudo chown root:root /etc/lru-llm/*.env
sudo chmod 600 /etc/lru-llm/*.env
```

체크:

- [ ] `lru-vllm.service`가 먼저 뜬다.
- [ ] `lru-llm-wrapper.service`는 vLLM 이후 뜬다.
- [ ] `Restart=on-failure`
- [ ] 로그 확인 가능

로그:

```bash
journalctl -u lru-vllm -f
journalctl -u lru-llm-wrapper -f
```

## 15. Rollback / fallback

가장 빠른 rollback:

```env
AI_LLM_ENABLED=false
```

그 다음 백엔드 재시작.

체크:

- [ ] LLM 장애 시 Spring fallback이 동작한다.
- [ ] 서비스 전체가 중단되지 않는다.
- [ ] 이전 env 파일을 timestamp로 백업해 둔다.

GPU 장애 시 임시 조치:

- [ ] 백엔드 `AI_LLM_ENABLED=false`
- [ ] wrapper를 `LRU_LLM_BACKEND=mock`으로 임시 실행
- [ ] vLLM `--max-model-len` 낮추기
- [ ] GPU 서버 재시작

## 16. 고도화 및 파인튜닝 로드맵

실전 연결 후 바로 파인튜닝하지 말고 아래 순서로 진행한다.

### 16.1 Prompt/schema 안정화

체크:

- [ ] 입력 snapshot schema 고정
- [ ] 출력 JSON schema 고정
- [ ] prompt version 고정
- [ ] LLM 응답 검증 로직 추가
- [ ] invalid JSON이면 fallback
- [ ] hallucination 방지 규칙 명시

추천 위치:

```text
docs/ai/contracts/session-report-input-v1.schema.json
docs/ai/contracts/session-report-output-v1.schema.json
docs/ai/prompts/counselor-session-report-v1.md
docs/ai/prompts/counselor-assistant-v1.md
```

### 16.2 데이터셋 수집

추천 위치:

```text
ml/qwen3_awq_server/datasets/session_report/v1/
ml/qwen3_awq_server/datasets/assistant/v1/
ml/qwen3_awq_server/eval/cases/
```

학습 데이터 형태:

```json
{
  "messages": [
    { "role": "system", "content": "상담사용 한국어 리포트를 JSON으로 작성한다." },
    { "role": "user", "content": "{ snapshot json }" },
    { "role": "assistant", "content": "{ validated report json }" }
  ],
  "metadata": {
    "prompt_version": "counselor-session-report-v1",
    "training_session_id_hash": "..."
  }
}
```

넣어도 되는 데이터:

- [ ] 세션 요약
- [ ] 게임별 정답률
- [ ] 평균 반응 시간
- [ ] 빠른 오답 수
- [ ] 주의집중 요약
- [ ] 상담사가 검수한 리포트

넣으면 안 되는 데이터:

- [ ] 아동 실명
- [ ] 카메라 이미지/영상
- [ ] raw attention samples 전체
- [ ] 민감 상담 메모
- [ ] production DB dump 원본
- [ ] 불필요한 개인정보

### 16.3 평가셋 구축

평가 기준:

- [ ] JSON schema 통과율
- [ ] 근거가 snapshot 값과 일치하는지
- [ ] 진단/낙인 표현이 없는지
- [ ] 개인정보 노출이 없는지
- [ ] 한국어 문장이 상담사에게 유용한지
- [ ] 추천 난이도가 안정적인지

비교 대상:

- [ ] rule-based fallback
- [ ] Qwen3-4B-AWQ zero-shot
- [ ] prompt 개선 버전
- [ ] LoRA/QLoRA 후보

### 16.4 LoRA/QLoRA

추천 순서:

```text
1. Qwen3-4B-AWQ + prompt 개선
2. 평가셋으로 한계 확인
3. Qwen3-4B 계열 base/instruct 모델에 LoRA 또는 QLoRA
4. adapter 평가
5. vLLM LoRA adapter 서빙 검토
```

주의:

- AWQ 모델은 주로 추론용 quantized 모델이다.
- fine-tuning은 보통 base/instruct 모델에 LoRA/QLoRA로 진행한다.
- adapter 서빙은 vLLM의 LoRA 기능을 검토한다.

예시:

```bash
vllm serve Qwen/Qwen3-4B \
  --enable-lora \
  --lora-modules lru-report=/path/to/lora-adapter \
  --host 0.0.0.0 \
  --port 8001
```

## 17. 완료 기준

1차 완료:

- [ ] GPU 서버에서 Qwen3-4B-AWQ vLLM 실행
- [ ] FastAPI wrapper가 vLLM proxy로 실행
- [ ] EC2 백엔드에서 GPU wrapper 호출 성공
- [ ] Spring AI 분석 API가 실제 LLM 응답을 받음
- [ ] 프론트에서 mock 없이 실제 AI 결과 확인

2차 완료:

- [ ] prompt/schema 버전 관리
- [ ] eval case 최소 30개 확보
- [ ] fallback 대비 LLM 품질 비교
- [ ] 개인정보 제거 규칙 문서화

3차 완료:

- [ ] LoRA/QLoRA 데이터셋 구축
- [ ] fine-tuning 실험
- [ ] eval 기준 통과
- [ ] adapter 또는 tuned model 배포 전략 확정
