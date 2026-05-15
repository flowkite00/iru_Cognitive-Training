param(
  [string]$BaseUrl = "http://127.0.0.1:8080/api/v1",
  [string]$Token = $env:LRU_COUNSELOR_TOKEN,
  [string]$DatasetVersion = ("assistant-qa-reviewed-" + (Get-Date -Format "yyyyMMdd-HHmmss")),
  [string]$Output = "",
  [string]$Split = "train",
  [string[]]$ReviewStatuses = @("APPROVED", "EDITED"),
  [bool]$TrainingApprovedOnly = $true,
  [string[]]$ModelNames = @("Qwen/Qwen3-4B-AWQ"),
  [string]$FromDate = "",
  [string]$ToDate = "",
  [string]$CounselorId = "4",
  [string]$CounselorEmail = "dkssud096@naver.com",
  [string]$JwtSecret = $env:JWT_SECRET
)

$ErrorActionPreference = "Stop"
$repoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..\..")
$exportDir = Join-Path $repoRoot "ml\fine_tuning\data\exports"
New-Item -ItemType Directory -Force -Path $exportDir | Out-Null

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

if ([string]::IsNullOrWhiteSpace($Output)) {
  $Output = Join-Path $exportDir "$DatasetVersion.$Split.jsonl"
}

$body = @{
  useCase = "COUNSELOR_ASSISTANT"
  datasetVersion = $DatasetVersion
  reviewStatuses = $ReviewStatuses
  trainingApprovedOnly = $TrainingApprovedOnly
  modelNames = $ModelNames
  split = $Split
}

if (-not [string]::IsNullOrWhiteSpace($FromDate)) {
  $body.fromDate = $FromDate
}

if (-not [string]::IsNullOrWhiteSpace($ToDate)) {
  $body.toDate = $ToDate
}

$headers = @{
  Authorization = "Bearer $Token"
  "Content-Type" = "application/json"
}

$createUrl = $BaseUrl.TrimEnd("/") + "/counselor/llm-jsonl-exports"
$requestJson = $body | ConvertTo-Json -Depth 10 -Compress
Write-Output "Creating export: $DatasetVersion"
$createResponse = Invoke-RestMethod -Uri $createUrl -Method Post -Headers $headers -Body $requestJson
$export = $createResponse.data

if ($null -eq $export) {
  throw "Export API returned no data."
}

Write-Output "Export id=$($export.exportId), status=$($export.status), lines=$($export.lineCount)"

$downloadUrl = $BaseUrl.TrimEnd("/") + "/counselor/llm-jsonl-exports/$($export.exportId)/download"
Invoke-WebRequest -UseBasicParsing -Uri $downloadUrl -Headers @{ Authorization = "Bearer $Token" } -OutFile $Output

$lineCount = 0
if (Test-Path $Output) {
  $lineCount = (Get-Content -Path $Output | Measure-Object -Line).Lines
}

Write-Output "Downloaded: $Output"
Write-Output "Downloaded lines=$lineCount"

if ($lineCount -eq 0) {
  Write-Warning "Export file is empty. You need APPROVED/EDITED reviews with isTrainingApproved=true before training."
}
