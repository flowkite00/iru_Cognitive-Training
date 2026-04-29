$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$apk = Join-Path $projectRoot "android\app\build\outputs\apk\debug\app-debug.apk"
$packageName = "com.s14p31s201.studentapp"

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

  throw "adb.exe not found. Set ANDROID_HOME or ANDROID_SDK_ROOT, or add adb.exe to PATH."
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

$adb = Resolve-AdbPath
$deviceId = Select-AndroidDevice $adb

if (-not (Test-Path -LiteralPath $adb)) {
  throw "adb.exe not found at $adb"
}

if (-not (Test-Path -LiteralPath $apk)) {
  throw "Debug APK not found. Run npm run android:build first."
}

Write-Host "[student-app] Using Android device: $deviceId"

& $adb -s $deviceId install -r -d -g $apk
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

& $adb -s $deviceId reverse tcp:8081 tcp:8081
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

& $adb -s $deviceId shell am force-stop $packageName
if ($LASTEXITCODE -ne 0) {
  exit $LASTEXITCODE
}

& $adb -s $deviceId shell monkey -p $packageName -c android.intent.category.LAUNCHER 1
exit $LASTEXITCODE
