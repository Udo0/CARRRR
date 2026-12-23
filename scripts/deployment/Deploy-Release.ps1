param(
    [Parameter(Mandatory = $true)]
    [string]$ReleasePath,

    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[a-f0-9]{40}$')]
    [string]$Revision
)

$ErrorActionPreference = "Stop"
$PSNativeCommandUseErrorActionPreference = $false

if (
    $env:GITHUB_ACTIONS -ne "true" -or
    $env:GITHUB_REF -ne "refs/heads/main"
) {
    throw "Deployment is restricted to GitHub Actions on main."
}

$mode = $env:CARRR_DEPLOY_MODE

if ([string]::IsNullOrWhiteSpace($mode)) {
    $mode = "preview"
}

if ($mode -notin @("preview", "publish")) {
    throw "Invalid deployment mode."
}

$requiredSecrets = @(
    "WEBDEPLOY_URL",
    "WEBDEPLOY_SITE",
    "WEBDEPLOY_USERNAME",
    "WEBDEPLOY_PASSWORD",
    "CARRR_SITE_URL"
)

foreach ($name in $requiredSecrets) {
    if ([string]::IsNullOrWhiteSpace(
        [Environment]::GetEnvironmentVariable($name)
    )) {
        throw "Required secret missing: $name"
    }
}

$endpoint = [uri]$env:WEBDEPLOY_URL

if (
    $endpoint.Scheme -ne "https" -or
    $endpoint.Port -ne 8172 -or
    $endpoint.AbsolutePath -ne "/MsDeploy.axd" -or
    $endpoint.Query -ne "?site=$($env:WEBDEPLOY_SITE)"
) {
    throw "Invalid WebDeploy destination."
}

foreach ($name in $requiredSecrets) {
    $value = [Environment]::GetEnvironmentVariable($name)

    if ($value -match '[\s,''"]') {
        throw "Unsupported characters in deployment setting: $name"
    }
}

$site = [uri]$env:CARRR_SITE_URL

if (
    $site.Scheme -ne "https" -or
    $site.AbsolutePath -ne "/" -or
    $site.Query -or
    $site.Fragment -or
    $site.UserInfo
) {
    throw "Invalid public website URL."
}

$baseUrl = $site.AbsoluteUri.TrimEnd("/")

$release = [IO.Path]::GetFullPath($ReleasePath)

$marker = Join-Path $release "wwwroot/carrr-release.txt"

if (-not (Test-Path -LiteralPath $marker)) {
    throw "Release marker missing."
}

if ((Get-Content $marker -Raw).Trim() -ne $Revision) {
    throw "Release revision mismatch."
}

$blocked = Get-ChildItem $release -Recurse -File -Force |
    Where-Object {
        $_.Name -eq "web.config" -or
        $_.Name -like "appsettings*.json" -or
        $_.Name -like ".env*" -or
        $_.Name -like "*.publishsettings" -or
        $_.Extension -in @(
            ".bak", ".mdf", ".ldf", ".sql",
            ".pfx", ".pem", ".key", ".pubxml"
        )
    }

if ($blocked) {
    throw "Blocked files detected."
}

$msdeploy = "C:\Program Files\IIS\Microsoft Web Deploy V3\msdeploy.exe"

if (-not (Test-Path $msdeploy)) {
    $command = Get-Command msdeploy.exe -ErrorAction SilentlyContinue

    if (-not $command) {
        throw "Web Deploy executable not installed."
    }

    $msdeploy = $command.Source
}

$destination = "-dest:contentPath=$($env:WEBDEPLOY_SITE),ComputerName=$($env:WEBDEPLOY_URL),UserName=$($env:WEBDEPLOY_USERNAME),Password=$($env:WEBDEPLOY_PASSWORD),AuthType=Basic"

$deployArgs = @(
    "-verb:sync",
    "-source:contentPath=$release",
    $destination,
    "-enableRule:DoNotDeleteRule"
)

function Invoke-SafeDeploy {
    param([string[]]$Arguments)

    $log = Join-Path $env:RUNNER_TEMP (
        "msdeploy-" + [guid]::NewGuid() + ".log"
    )

    try {
        & $msdeploy @Arguments *> $log

        if ($LASTEXITCODE -ne 0) {
            $diagnostic = Get-Content $log -Raw

            if ($diagnostic -match "certificate|trust relationship") {
                throw "WebDeploy TLS certificate validation failed."
            }

            if ($diagnostic -match "401|unauthorized|authentication") {
                throw "WebDeploy authentication failed."
            }

            throw "WebDeploy failed. Exit code: $LASTEXITCODE"
        }
    }
    finally {
        if (Test-Path $log) {
            Remove-Item $log -Force
        }
    }
}

function Test-LiveSite {
    param([bool]$CheckRevision)

    try {
        $options = @{
            TimeoutSec = 20
            MaximumRedirection = 0
            SkipHttpErrorCheck = $true
        }

        $loginResponse = Invoke-WebRequest `
            -Uri "$baseUrl/login" @options

        $api = Invoke-WebRequest `
            -Uri "$baseUrl/api/vehicles" @options

        if ($loginResponse.StatusCode -ne 200) {
            return $false
        }

        if (
            $api.StatusCode -ne 401 -or
            ($api.Headers["Cache-Control"] -join ",") -notmatch "no-store"
        ) {
            return $false
        }

        if ($CheckRevision) {
            $version = Invoke-WebRequest `
                -Uri "$baseUrl/carrr-release.txt?revision=$Revision" @options

            return (
                $version.StatusCode -eq 200 -and
                $version.Content.Trim() -eq $Revision
            )
        }

        return $true
    }
    catch {
        return $false
    }
}

if (-not (Test-LiveSite -CheckRevision $false)) {
    throw "Existing website failed the pre-deployment check."
}

Write-Host "===== WEBDEPLOY DRY RUN ====="

Invoke-SafeDeploy -Arguments (
    $deployArgs + "-whatif"
)

Write-Host "DRY RUN PASSED"

if ($mode -eq "preview") {
    Write-Host "PREVIEW ONLY: No files deployed."
    return
}

Write-Host "===== PRODUCTION DEPLOYMENT ====="

Invoke-SafeDeploy -Arguments (
    $deployArgs + "-enableRule:AppOffline"
)

for ($attempt = 1; $attempt -le 12; $attempt++) {
    if (Test-LiveSite -CheckRevision $true) {
        Write-Host "PRODUCTION DEPLOYMENT VERIFIED"
        return
    }

    Start-Sleep -Seconds 10
}

throw "Deployment completed but live verification failed."
