# Round 06 Attention ML Service

FastAPI wrapper for `safe_model_server.py`.

## Local Run

```powershell
cd ml/round_06_safe_attention_model
pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8008
```

Tablet builds must use the server machine IP, not `127.0.0.1`.

```powershell
$env:EXPO_PUBLIC_ATTENTION_ML_API_URL='http://YOUR_PC_OR_SERVER_IP:8008'
npm run android
```

## Health Check

```powershell
Invoke-RestMethod http://127.0.0.1:8008/health
```

## Prediction

```powershell
Invoke-RestMethod http://127.0.0.1:8008/predict-window `
  -Method Post `
  -ContentType 'application/json' `
  -Body '{"model_profile":"relaxed","facePresent_mean":1,"faceDetectedScore_mean":90,"faceCenteredScore_mean":80,"selectedFaceArea_mean":0.04}'
```
