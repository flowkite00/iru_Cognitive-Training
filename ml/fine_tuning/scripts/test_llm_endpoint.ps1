param(
  [string]$BaseUrl = "http://13.125.13.251:8000/v1",
  [string]$ApiKey = $env:AI_LLM_API_KEY,
  [int]$TimeoutSeconds = 10
)

$ErrorActionPreference = "Stop"
$headers = @{}
if (-not [string]::IsNullOrWhiteSpace($ApiKey)) {
  $headers.Authorization = "Bearer $ApiKey"
}

$modelsUrl = $BaseUrl.TrimEnd("/") + "/models"
Write-Output "Checking $modelsUrl"
$models = Invoke-WebRequest -UseBasicParsing -Uri $modelsUrl -Headers $headers -TimeoutSec $TimeoutSeconds
Write-Output "models status=$($models.StatusCode)"
Write-Output $models.Content

$chatUrl = $BaseUrl.TrimEnd("/") + "/chat/completions"
$body = @{
  model = "Qwen/Qwen3-4B-AWQ"
  messages = @(
    @{ role = "user"; content = "짧게 한국어로 연결 확인이라고 답해줘." }
  )
  max_tokens = 64
  temperature = 0.2
} | ConvertTo-Json -Depth 8 -Compress

Write-Output "Checking $chatUrl"
$chat = Invoke-WebRequest -UseBasicParsing -Uri $chatUrl -Headers ($headers + @{"Content-Type"="application/json"}) -Method Post -Body $body -TimeoutSec $TimeoutSeconds
Write-Output "chat status=$($chat.StatusCode)"
Write-Output $chat.Content
