param(
    [string]$BaseUrl = 'http://localhost:8080',
    [string]$Email = 'admin@local',
    [string]$Password = 'Znyh617617'
)

$ErrorActionPreference = 'Stop'
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$projectRoot = Split-Path -Parent (Split-Path -Parent $scriptDir)
$k6Script = Join-Path $scriptDir 'exp21-unlimited-rerun.js'
$rawDir = Join-Path $scriptDir '实验记录\raw'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$k6Log = Join-Path $rawDir "exp21-unlimited-rerun-$stamp-k6.txt"
$summary = Join-Path $rawDir "exp21-unlimited-rerun-$stamp-summary.json"

$health = Invoke-RestMethod -Method Get -Uri "$BaseUrl/actuator/health"
if ($health.status -ne 'UP') {
    throw "Backend health is not UP. Current status: $($health.status)"
}

$loginBody = @{ email = $Email; password = $Password } | ConvertTo-Json
$login = Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/auth/login" -ContentType 'application/json' -Body $loginBody
$token = $login.data.token
if ([string]::IsNullOrWhiteSpace($token)) {
    throw 'Login succeeded but no JWT token was returned.'
}

New-Item -ItemType Directory -Force -Path $rawDir | Out-Null
$oldToken = $env:K6_TOKEN
$k6ConfigNames = @(
    'K6_OPTIONS', 'K6_SCENARIOS', 'K6_VUS', 'K6_DURATION', 'K6_ITERATIONS',
    'K6_RPS', 'K6_STAGES', 'K6_EXEC', 'K6_MAX_VUS'
)
$oldK6Config = @{}
try {
    foreach ($name in $k6ConfigNames) {
        $oldK6Config[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
        Remove-Item "Env:$name" -ErrorAction SilentlyContinue
    }
    $env:K6_TOKEN = $token
    Write-Host "JWT acquired for $Email. Token will not be printed."
    Write-Host "Starting Exp21 unlimited rerun..."
    & k6 run $k6Script --summary-export $summary 2>&1 | Tee-Object -FilePath $k6Log
    if ($LASTEXITCODE -ne 0) {
        throw "k6 exited with code $LASTEXITCODE"
    }
    Write-Host "Saved k6 log: $k6Log"
    Write-Host "Saved summary: $summary"
}
finally {
    if ($null -eq $oldToken) { Remove-Item Env:K6_TOKEN -ErrorAction SilentlyContinue }
    else { $env:K6_TOKEN = $oldToken }
    foreach ($name in $k6ConfigNames) {
        if ($null -eq $oldK6Config[$name]) { Remove-Item "Env:$name" -ErrorAction SilentlyContinue }
        else { Set-Item "Env:$name" $oldK6Config[$name] }
    }
}
