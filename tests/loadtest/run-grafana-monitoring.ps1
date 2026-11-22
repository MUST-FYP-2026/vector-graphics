param(
    [int]$VUs = 100,
    [string]$Duration = '60s',
    [int]$GrafanaPort = 3001,
    [int]$PrometheusPort = 9090,
    [switch]$SkipLoadTest
)

$ErrorActionPreference = 'Stop'
$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$MonitoringDir = Join-Path $ProjectRoot 'monitoring'
$RawDir = (Get-ChildItem -LiteralPath (Join-Path $ProjectRoot 'tests\loadtest') -Directory -Recurse |
    Where-Object { $_.Name -eq 'raw' } | Select-Object -First 1).FullName
$PromConfig = Join-Path $MonitoringDir 'prometheus.yml'
$Dashboard = Join-Path $ProjectRoot 'backend\dashboard-12900.json'
$K6Script = Join-Path $ProjectRoot 'tests\loadtest\k6-network.js'

function Wait-Http($Url, $Name, $TimeoutSec = 90) {
    $deadline = (Get-Date).AddSeconds($TimeoutSec)
    do {
        try {
            $r = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 5
            if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500) {
                Write-Host "$Name is ready: $Url" -ForegroundColor Green
                return
            }
        } catch { }
        Start-Sleep -Seconds 2
    } while ((Get-Date) -lt $deadline)
    throw "$Name did not become ready: $Url"
}

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw 'Docker was not found. Start Docker Desktop first.'
}
if (-not (Get-Command k6 -ErrorAction SilentlyContinue) -and -not $SkipLoadTest) {
    throw 'k6 was not found. Use -SkipLoadTest to start monitoring only.'
}
if (-not (Test-Path $PromConfig)) { throw "Prometheus config not found: $PromConfig" }
if (-not (Test-Path $Dashboard)) { throw "Grafana dashboard not found: $Dashboard" }

docker info *> $null
if ($LASTEXITCODE -ne 0) { throw 'Docker Desktop is not running.' }

$GrafanaProvision = Join-Path $MonitoringDir 'grafana-provisioning'
$DatasourceDir = Join-Path $GrafanaProvision 'datasources'
$DashboardDir = Join-Path $GrafanaProvision 'dashboards'
New-Item -ItemType Directory -Force -Path $DatasourceDir, $DashboardDir | Out-Null
$GrafanaDashboardFile = Join-Path $MonitoringDir 'grafana-dashboard-12900.json'
$dashboardText = Get-Content -LiteralPath $Dashboard -Raw -Encoding UTF8
$dashboardText = $dashboardText.Replace('${DS_PROMETHEUS}', 'prometheus')
$dashboardText | Set-Content -LiteralPath $GrafanaDashboardFile -Encoding UTF8

@('apiVersion: 1','datasources:','  - name: Prometheus','    uid: prometheus','    type: prometheus','    access: proxy','    url: http://host.docker.internal:9090','    isDefault: true','    editable: true') |
    Set-Content -LiteralPath (Join-Path $DatasourceDir 'prometheus.yml') -Encoding UTF8

@('apiVersion: 1','providers:','  - name: SpringBoot','    orgId: 1','    folder: Vector Graphics','    type: file','    disableDeletion: false','    updateIntervalSeconds: 10','    options:','      path: /var/lib/grafana/dashboards') |
    Set-Content -LiteralPath (Join-Path $DashboardDir 'provider.yml') -Encoding UTF8

function Ensure-Container($Name, $Image, $DockerArgs) {
    $existing = docker ps -a --filter "name=^$Name$" --format '{{.Names}}'
    if ($existing -eq $Name) {
        docker start $Name *> $null
        Write-Host "Started container: $Name" -ForegroundColor Green
    } else {
        & docker run -d --name $Name @DockerArgs $Image | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "Docker failed to create container: $Name" }
        Write-Host "Created container: $Name" -ForegroundColor Green
    }
}

$promHost = (Resolve-Path $PromConfig).Path
$grafanaHost = (Resolve-Path $GrafanaProvision).Path
$dashboardHost = (Resolve-Path $GrafanaDashboardFile).Path
$promConfigDocker = $promHost.Replace('\','/')
$grafanaHostDocker = $grafanaHost.Replace('\','/')
$dashboardHostDocker = $dashboardHost.Replace('\','/')

Ensure-Container 'vg-prometheus' 'prom/prometheus:latest' @(
    '-p', "$PrometheusPort`:9090",
    '-v', "$promConfigDocker`:/etc/prometheus/prometheus.yml:ro",
    '--add-host=host.docker.internal:host-gateway',
    '--network', 'bridge',
    '--restart', 'unless-stopped'
)

Ensure-Container 'vg-grafana' 'grafana/grafana:latest' @(
    '-p', "$GrafanaPort`:3000",
    '-v', "$grafanaHostDocker`:/etc/grafana/provisioning:ro",
    '-v', "$dashboardHostDocker`:/var/lib/grafana/dashboards/dashboard-12900.json:ro",
    '--add-host=host.docker.internal:host-gateway',
    '--network', 'bridge',
    '--restart', 'unless-stopped'
)

Wait-Http "http://localhost:$PrometheusPort/-/ready" 'Prometheus'
Wait-Http "http://localhost:$GrafanaPort/api/health" 'Grafana'
Wait-Http 'http://localhost:8080/actuator/health' 'Backend health'

$metricProbe = Invoke-WebRequest -Uri 'http://localhost:8080/actuator/prometheus' -UseBasicParsing -TimeoutSec 10
if ($metricProbe.Content -notmatch 'jvm_|http_server_|process_') {
    throw 'Backend is healthy but /actuator/prometheus returned no expected metrics.'
}
Write-Host 'Backend Prometheus metrics confirmed.' -ForegroundColor Green

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$prefix = Join-Path $RawDir "grafana-exp19-$stamp"
New-Item -ItemType Directory -Force -Path $RawDir | Out-Null

if (-not $SkipLoadTest) {
    $loginBody = @{ email = 'admin@local'; password = 'Znyh617617' } | ConvertTo-Json
    $login = Invoke-RestMethod -Method Post -Uri 'http://localhost:8080/api/auth/login' -ContentType 'application/json' -Body $loginBody
    $token = $login.data.token
    if ([string]::IsNullOrWhiteSpace($token)) { throw 'Login succeeded but no JWT was returned.' }

    Write-Host "Starting load test: $VUs VUs / $Duration. Grafana: http://localhost:$GrafanaPort" -ForegroundColor Cyan
    $env:K6_VUS = "$VUs"
    $env:K6_DURATION = $Duration
    $env:K6_TOKEN = $token
    $env:K6_OUT = "json=$prefix-k6.json"
    k6 run --summary-export "$prefix-summary.json" $K6Script 2> "$prefix-k6-error.txt" | Tee-Object -FilePath "$prefix-k6.txt"
    Remove-Item Env:K6_TOKEN -ErrorAction SilentlyContinue
    Remove-Item Env:K6_OUT -ErrorAction SilentlyContinue
    Write-Host "Load test results saved to: $prefix-summary.json" -ForegroundColor Green
}

Write-Host ''
Write-Host 'Monitoring is running:' -ForegroundColor Cyan
Write-Host "  Grafana:    http://localhost:$GrafanaPort"
Write-Host "  Prometheus: http://localhost:$PrometheusPort"
Write-Host '  Dashboard:  SpringBoot APM Dashboard'
Write-Host ''
Write-Host '查看容器：docker ps --filter name=vg-prometheus --filter name=vg-grafana' -ForegroundColor DarkGray
