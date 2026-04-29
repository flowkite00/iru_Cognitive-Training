$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$androidRoot = Join-Path $projectRoot "android"
$apk = Join-Path $androidRoot "app\build\outputs\apk\debug\app-debug.apk"
$openScript = Join-Path $PSScriptRoot "open-android-dev-client.ps1"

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

function Invoke-Checked {
  param(
    [string]$FilePath,
    [string[]]$Arguments,
    [string]$WorkingDirectory = $null
  )

  if ($WorkingDirectory) {
    Push-Location $WorkingDirectory
  }

  try {
    & $FilePath @Arguments
    if ($LASTEXITCODE -ne 0) {
      exit $LASTEXITCODE
    }
  } finally {
    if ($WorkingDirectory) {
      Pop-Location
    }
  }
}

function Get-ConnectedAndroidDevices {
  param([string]$AdbPath)

  $deviceIds = @()
  $lines = & $AdbPath devices
  foreach ($line in $lines) {
    if ($line -match "^\s*$" -or $line -match "^List of devices attached") {
      continue
    }

    $parts = $line -split "`t"
    if ($parts.Length -ge 2 -and $parts[1].Trim() -eq "device") {
      $deviceIds += $parts[0].Trim()
    }
  }

  return $deviceIds
}

function Select-AndroidDevice {
  param([string]$AdbPath)

  $deviceIds = @(Get-ConnectedAndroidDevices $AdbPath)
  if ($deviceIds.Count -eq 0) {
    throw "No Android device found. Connect the tablet with USB or wireless debugging."
  }

  if ($env:ANDROID_SERIAL -and ($deviceIds -contains $env:ANDROID_SERIAL)) {
    return $env:ANDROID_SERIAL
  }

  $usbDevices = @($deviceIds | Where-Object { $_ -notmatch "_adb-tls-connect\._tcp$" -and $_ -notmatch "^[0-9.]+:\d+$" })
  if ($usbDevices.Count -eq 1) {
    return $usbDevices[0]
  }

  $mdnsGroups = @{}
  foreach ($deviceId in $deviceIds) {
    if ($deviceId -match "_adb-tls-connect\._tcp$") {
      $normalizedDeviceId = $deviceId -replace " \(\d+\)(?=\._adb-tls-connect\._tcp$)", ""
      if (-not $mdnsGroups.ContainsKey($normalizedDeviceId)) {
        $mdnsGroups[$normalizedDeviceId] = @()
      }
      $mdnsGroups[$normalizedDeviceId] += $deviceId
    }
  }

  if ($mdnsGroups.Keys.Count -eq 1) {
    $normalizedDeviceId = @($mdnsGroups.Keys)[0]
    if ($deviceIds -contains $normalizedDeviceId) {
      return $normalizedDeviceId
    }
    return @($mdnsGroups[$normalizedDeviceId])[0]
  }

  $deviceList = $deviceIds -join ", "
  throw "Multiple Android devices found. Set ANDROID_SERIAL to one of: $deviceList"
}

function Get-PortOwnerPid {
  param([int]$Port)

  $lines = & netstat -ano | Select-String "LISTENING"
  foreach ($line in $lines) {
    $parts = ($line.ToString() -split "\s+") | Where-Object { $_ }
    if ($parts.Length -ge 5 -and $parts[1] -match "[:.]$Port$") {
      return [int]$parts[4]
    }
  }

  return $null
}

function Test-MetroReady {
  param([string]$StatusUrl)

  try {
    $status = Invoke-WebRequest -UseBasicParsing -Uri $StatusUrl -TimeoutSec 5
    return $status.Content -match "packager-status:running"
  } catch {
    return $false
  }
}

$adb = Resolve-AdbPath
$metroUrl = "http://127.0.0.1:8081"
$metroStatusUrl = "$metroUrl/status"

if ($env:LOCALAPPDATA) {
  $env:GRADLE_USER_HOME = Join-Path $env:LOCALAPPDATA "GradleStudentApp"
}

Write-Host "[student-app] Checking connected Android device..."
Invoke-Checked $adb @("wait-for-device")
Invoke-Checked $adb @("devices")
$deviceId = Select-AndroidDevice $adb
$env:ANDROID_SERIAL = $deviceId
Write-Host "[student-app] Using Android device: $deviceId"

$metroPid = Get-PortOwnerPid 8081
$reuseExistingMetro = $false
if ($metroPid) {
  if (Test-MetroReady $metroStatusUrl) {
    $reuseExistingMetro = $true
    Write-Host "[student-app] Reusing existing Metro server on port 8081 (PID $metroPid)."
  } else {
    Write-Host "[student-app] Port 8081 is already in use by PID $metroPid, but it is not a healthy Metro server."
    Write-Host "[student-app] Stop it first: Stop-Process -Id $metroPid -Force"
    exit 1
  }
}

Write-Host "[student-app] Building debug APK..."
Invoke-Checked ".\gradlew.bat" @(
  "app:assembleDebug",
  "-x",
  "lint",
  "-x",
  "test",
  "--configure-on-demand",
  "--build-cache",
  "-PreactNativeDevServerPort=8081",
  "-PreactNativeArchitectures=arm64-v8a,armeabi-v7a"
) $androidRoot

if (-not (Test-Path -LiteralPath $apk)) {
  throw "Debug APK not found at $apk"
}

Write-Host "[student-app] Installing APK with adb..."
Invoke-Checked $adb @("-s", $deviceId, "install", "-r", "-d", "-g", $apk)

Write-Host "[student-app] Preparing adb reverse tunnel..."
Invoke-Checked $adb @("-s", $deviceId, "reverse", "tcp:8081", "tcp:8081")

Write-Host "[student-app] Metro will start now. The app will open when Metro is ready..."
Write-Host "[student-app] Metro URL for device: $metroUrl"
Start-Process powershell.exe -WindowStyle Hidden -ArgumentList @(
  "-NoProfile",
  "-ExecutionPolicy",
  "Bypass",
  "-File",
  $openScript,
  "-DeviceId",
  $deviceId,
  "-MetroUrl",
  $metroUrl
)

if ($reuseExistingMetro) {
  Write-Host "[student-app] App will open through the existing Metro server."
  exit 0
}

Push-Location $projectRoot
try {
  & npx expo start --dev-client --localhost --max-workers 1 --clear
  exit $LASTEXITCODE
} finally {
  Pop-Location
}
