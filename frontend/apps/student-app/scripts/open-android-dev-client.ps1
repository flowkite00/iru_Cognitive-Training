param(
  [int]$DelaySeconds = 0,
  [string]$DeviceId = "",
  [string]$PackageName = "com.s14p31s201.studentapp",
  [string]$MetroUrl = "http://127.0.0.1:8081",
  [int]$MetroReadyTimeoutSeconds = 180
)

$ErrorActionPreference = "Stop"

function Resolve-AdbPath {
  $candidatePaths = @()

  if ($env:ANDROID_HOME) {
    $candidatePaths += Join-Path $env:ANDROID_HOME "platform-tools\adb.exe"
  }
  if ($env:ANDROID_SDK_ROOT) {
    $candidatePaths += Join-Path $env:ANDROID_SDK_ROOT "platform-tools\adb.exe"
  }
  if ($env:LOCALAPPDATA) {
    $candidatePaths += Join-Path $env:LOCALAPPDATA "Android\Sdk\platform-tools\adb.exe"
  }

  foreach ($candidate in $candidatePaths) {
    if (Test-Path -LiteralPath $candidate) {
      return $candidate
    }
  }

  $pathAdb = Get-Command "adb.exe" -ErrorAction SilentlyContinue
  if ($pathAdb) {
    return $pathAdb.Source
  }

  throw "adb.exe not found. Install Android SDK Platform-Tools or add adb.exe to PATH."
}

if ($DelaySeconds -gt 0) {
  Start-Sleep -Seconds $DelaySeconds
}

$adb = Resolve-AdbPath
$metroUri = [System.Uri]$MetroUrl
$metroOrigin = $metroUri.GetLeftPart([System.UriPartial]::Authority)
$metroStatusUrl = "$metroOrigin/status"
$metroBundleUrl = "$metroOrigin/node_modules/expo-router/entry.bundle?platform=android&dev=true&minify=false"
$encodedMetroUrl = [System.Uri]::EscapeDataString($MetroUrl)
$devClientUrl = "exp+student-app://expo-development-client/?url=$encodedMetroUrl"
$adbTargetArgs = @()
if ($DeviceId) {
  $adbTargetArgs = @("-s", $DeviceId)
}

$deadline = (Get-Date).AddSeconds($MetroReadyTimeoutSeconds)
do {
  try {
    $status = Invoke-WebRequest -UseBasicParsing -Uri $metroStatusUrl -TimeoutSec 5
    if ($status.Content -match "packager-status:running") {
      break
    }
  } catch {
    Start-Sleep -Seconds 2
  }
} while ((Get-Date) -lt $deadline)

if ((Get-Date) -ge $deadline) {
  Write-Error "Metro did not become ready on $metroStatusUrl."
  exit 1
}

$prewarmBundlePath = Join-Path ([System.IO.Path]::GetTempPath()) "student-app-android.bundle"
try {
  Invoke-WebRequest `
    -UseBasicParsing `
    -Uri $metroBundleUrl `
    -TimeoutSec 240 `
    -OutFile $prewarmBundlePath | Out-Null
} catch {
  Write-Error "Metro failed to build the Android bundle before opening the app. $($_.Exception.Message)"
  exit 1
} finally {
  if (Test-Path -LiteralPath $prewarmBundlePath) {
    Remove-Item -LiteralPath $prewarmBundlePath -Force
  }
}

& $adb @adbTargetArgs wait-for-device
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

& $adb @adbTargetArgs reverse tcp:8081 tcp:8081
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

& $adb @adbTargetArgs shell am force-stop $PackageName
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

& $adb @adbTargetArgs shell am start -a android.intent.action.VIEW -d $devClientUrl
if ($LASTEXITCODE -eq 0) {
  exit 0
}

& $adb @adbTargetArgs shell monkey -p $PackageName -c android.intent.category.LAUNCHER 1
exit $LASTEXITCODE
