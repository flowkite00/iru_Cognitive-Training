param(
  [string]$BaseUrl = "http://127.0.0.1:8080/api/v1",
  [string]$Token = $env:LRU_COUNSELOR_TOKEN,
  [double]$DelaySeconds = 0.3,
  [double]$TimeoutSeconds = 90.0,
  [int]$MaxRetries = 2,
  [int]$AbortAfterConsecutiveFailures = 5,
  [int]$MainOffset = 0,
  [int]$SafetyOffset = 0,
  [int]$CoverageOffset = 0,
  [string]$RunStamp = (Get-Date -Format "yyyyMMdd-HHmmss"),
  [string]$CounselorId = "4",
  [string]$CounselorEmail = "dkssud096@naver.com",
  [string]$JwtSecret = $env:JWT_SECRET
)

$ErrorActionPreference = "Stop"
$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..\..")
$runDir = Join-Path $repoRoot "ml\fine_tuning\data\question_runs"
New-Item -ItemType Directory -Force -Path $runDir | Out-Null

if ([string]::IsNullOrWhiteSpace($JwtSecret)) {
  $JwtSecret = "change-this-jwt-secret-change-this-jwt-secret"
}

function ConvertTo-Base64Url([byte[]]$Bytes) {
  return [Convert]::ToBase64String($Bytes).TrimEnd("=").Replace("+", "-").Replace("/", "_")
}

function New-LocalJwt([string]$Subject, [string]$Email, [string]$Secret) {
  $encoding = [Text.Encoding]::UTF8
  $now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
  $header = @{ alg = "HS256"; typ = "JWT" } | ConvertTo-Json -Compress
  $payload = @{
    sub = $Subject
    email = $Email
    iat = $now
    exp = ($now + 43200)
  } | ConvertTo-Json -Compress
  $encodedHeader = ConvertTo-Base64Url $encoding.GetBytes($header)
  $encodedPayload = ConvertTo-Base64Url $encoding.GetBytes($payload)
  $data = "$encodedHeader.$encodedPayload"
  $hmac = [System.Security.Cryptography.HMACSHA256]::new($encoding.GetBytes($Secret))
  $signature = ConvertTo-Base64Url $hmac.ComputeHash($encoding.GetBytes($data))
  return "$data.$signature"
}

if ([string]::IsNullOrWhiteSpace($Token)) {
  $Token = New-LocalJwt -Subject $CounselorId -Email $CounselorEmail -Secret $JwtSecret
}

$env:LRU_API_BASE_URL = $BaseUrl
$env:LRU_COUNSELOR_TOKEN = $Token

$sets = @(
  @{
    Name = "main"
    Input = "ml\fine_tuning\data\question_candidates\assistant_question_candidates.db_profiled_large.jsonl"
    Offset = $MainOffset
  },
  @{
    Name = "safety"
    Input = "ml\fine_tuning\data\question_candidates\assistant_question_candidates.safety_challenge.jsonl"
    Offset = $SafetyOffset
  },
  @{
    Name = "coverage"
    Input = "ml\fine_tuning\data\question_candidates\assistant_question_candidates.coverage_gaps.jsonl"
    Offset = $CoverageOffset
  }
)

foreach ($set in $sets) {
  $output = Join-Path $runDir "assistant_question_run.$RunStamp.$($set.Name).jsonl"
  $log = Join-Path $runDir "assistant_question_run.$RunStamp.$($set.Name).log"
  $runId = "assistant-full-$RunStamp-$($set.Name)"
  $inputPath = Join-Path $repoRoot $set.Input

  "[$(Get-Date -Format o)] Starting $($set.Name): $inputPath offset=$($set.Offset)" | Tee-Object -FilePath $log -Append
  python (Join-Path $repoRoot "ml\fine_tuning\scripts\run_assistant_question_candidates.py") `
    --input $inputPath `
    --output $output `
    --offset $set.Offset `
    --base-url $BaseUrl `
    --token $Token `
    --delay-seconds $DelaySeconds `
    --timeout-seconds $TimeoutSeconds `
    --max-retries $MaxRetries `
    --retry-delay-seconds 2.0 `
    --abort-statuses "400,401,403,404" `
    --abort-after-consecutive-failures $AbortAfterConsecutiveFailures `
    --run-id $runId `
    --execute 2>&1 | Tee-Object -FilePath $log -Append

  if ($LASTEXITCODE -ne 0) {
    throw "Question run failed for set '$($set.Name)' with exit code $LASTEXITCODE. See $log"
  }

  "[$(Get-Date -Format o)] Completed $($set.Name). Output: $output" | Tee-Object -FilePath $log -Append
}
