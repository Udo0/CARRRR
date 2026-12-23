param(
    [Parameter(Mandatory = $true)]
    [string]$OutputPath,

    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[a-f0-9]{40}$')]
    [string]$Revision
)

$ErrorActionPreference = "Stop"

$root = [IO.Path]::GetFullPath(
    (Join-Path $PSScriptRoot "../..")
)

$release = [IO.Path]::GetFullPath($OutputPath)

if (
    $release -eq $root -or
    $release.StartsWith(
        $root.TrimEnd('\', '/') + [IO.Path]::DirectorySeparatorChar,
        [StringComparison]::OrdinalIgnoreCase
    )
) {
    throw "Release output must be outside the repository."
}

if (Test-Path -LiteralPath $release) {
    throw "Release output directory already exists."
}

Push-Location $root

try {
    Write-Host "===== FRONTEND BUILD ====="

    npm.cmd ci --prefix Frontend

    if ($LASTEXITCODE -ne 0) {
        throw "Frontend dependency installation failed."
    }

    npm.cmd run build --prefix Frontend

    if ($LASTEXITCODE -ne 0) {
        throw "Frontend build failed."
    }

    Write-Host "===== BACKEND PUBLISH ====="

    dotnet publish Backend/Carrr.API/Carrr.API.csproj `
        -c Release `
        --output $release `
        --no-self-contained `
        -p:UseAppHost=false

    if ($LASTEXITCODE -ne 0) {
        throw "Backend publish failed."
    }

    $webRoot = Join-Path $release "wwwroot"

    New-Item -ItemType Directory -Force $webRoot | Out-Null

    Copy-Item "Frontend/dist/*" `
        -Destination $webRoot `
        -Recurse `
        -Force

    # Preserve existing hosting-side configuration.
    Get-ChildItem -LiteralPath $release `
        -File -Filter "appsettings*.json" |
        Remove-Item -Force

    $webConfig = Join-Path $release "web.config"

    if (Test-Path -LiteralPath $webConfig) {
        Remove-Item -LiteralPath $webConfig -Force
    }

    Set-Content `
        -Path (Join-Path $webRoot "carrr-release.txt") `
        -Value $Revision `
        -Encoding ASCII `
        -NoNewline

    $required = @(
        "Carrr.API.dll",
        "wwwroot/index.html",
        "wwwroot/sw.js",
        "wwwroot/carrr-release.txt"
    )

    foreach ($file in $required) {
        if (-not (Test-Path (Join-Path $release $file))) {
            throw "Required release file missing: $file"
        }
    }

    $blocked = Get-ChildItem $release -Recurse -File |
        Where-Object {
            $_.Extension -in @(
                ".bak", ".mdf", ".ldf", ".pfx",
                ".pem", ".key", ".pubxml", ".sql"
            ) -or
            $_.Name -like ".env*" -or
            $_.Name -like "appsettings*.json" -or
            $_.Name -eq "web.config" -or
            $_.Name -like "*.publishsettings"
        }

    if ($blocked) {
        throw "Blocked or configuration files found in release."
    }

    Write-Host "RELEASE PACKAGE VERIFIED"
    Write-Host "No database or hosting credentials included."
}
finally {
    Pop-Location
}
