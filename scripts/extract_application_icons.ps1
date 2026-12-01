[CmdletBinding()]
param(
    [string[]]$Path = @(),
    [string]$OutputDirectory = (Join-Path $PSScriptRoot "..\icon-staging"),
    [switch]$SkipStartMenu,
    [switch]$SkipUninstallRegistry
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

# Windows PowerShell 5.1: extrae el icono asociado al ejecutable sin iniciar la aplicación.
Add-Type -AssemblyName System.Drawing

$resolvedOutput = [System.IO.Path]::GetFullPath($OutputDirectory)
New-Item -ItemType Directory -Path $resolvedOutput -Force | Out-Null
$manifest = New-Object System.Collections.Generic.List[object]
$seen = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)

function ConvertTo-SafeFileName([string]$Value) {
    $name = [System.IO.Path]::GetFileNameWithoutExtension($Value)
    $name = $name -replace '[^\p{L}\p{Nd}._-]+', '-'
    $name = $name.Trim([char[]]@('-', '.', '_'))
    if ([string]::IsNullOrWhiteSpace($name)) { return "application" }
    return $name.ToLowerInvariant()
}

function Add-Candidate([string]$DisplayName, [string]$Executable, [string]$Source) {
    if ([string]::IsNullOrWhiteSpace($Executable)) { return }
    $candidate = [Environment]::ExpandEnvironmentVariables($Executable.Trim().Trim('"'))
    if (-not (Test-Path -LiteralPath $candidate -PathType Leaf)) { return }
    $fullPath = (Resolve-Path -LiteralPath $candidate).Path
    if ([IO.Path]::GetExtension($fullPath) -notin @(".exe", ".scr")) { return }
    if (-not $seen.Add($fullPath)) { return }

    $label = if ([string]::IsNullOrWhiteSpace($DisplayName)) {
        [IO.Path]::GetFileNameWithoutExtension($fullPath)
    } else { $DisplayName.Trim() }
    $slug = ConvertTo-SafeFileName $label
    $target = Join-Path $resolvedOutput ($slug + ".ico")
    $status = "extracted"
    $errorText = ""

    # Evita sobrescribir si dos aplicaciones comparten nombre visible.
    $suffix = 2
    while (Test-Path -LiteralPath $target) {
        $target = Join-Path $resolvedOutput ($slug + "-" + $suffix + ".ico")
        $suffix++
    }

    try {
        $icon = [System.Drawing.Icon]::ExtractAssociatedIcon($fullPath)
        if ($null -eq $icon) { throw "Windows no devolvió un icono asociado." }
        $stream = [IO.File]::Open($target, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write)
        try { $icon.Save($stream) } finally { $stream.Dispose(); $icon.Dispose() }
    } catch {
        $status = "failed"
        $errorText = $_.Exception.Message
        if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Force }
    }

    $manifest.Add([pscustomobject]@{
        display_name = $label
        suggested_slug = $slug
        source_path = $fullPath
        discovered_from = $Source
        icon_file = if ($status -eq "extracted") { [IO.Path]::GetFileName($target) } else { "" }
        status = $status
        error = $errorText
    })
}

# Rutas indicadas manualmente: útil para instaladores portables o ejecutables concretos.
foreach ($item in $Path) {
    Add-Candidate ([IO.Path]::GetFileNameWithoutExtension($item)) $item "manual"
}

if (-not $SkipStartMenu) {
    $shell = New-Object -ComObject WScript.Shell
    $menuRoots = @(
        [Environment]::GetFolderPath("CommonPrograms"),
        [Environment]::GetFolderPath("Programs")
    ) | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -Unique

    foreach ($root in $menuRoots) {
        Get-ChildItem -LiteralPath $root -Filter *.lnk -File -Recurse -ErrorAction SilentlyContinue |
            ForEach-Object {
                try {
                    $shortcut = $shell.CreateShortcut($_.FullName)
                    Add-Candidate $_.BaseName $shortcut.TargetPath "start-menu"
                } catch { }
            }
    }
}

if (-not $SkipUninstallRegistry) {
    $uninstallRoots = @(
        "HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*",
        "HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*",
        "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*"
    )
    foreach ($root in $uninstallRoots) {
        Get-ItemProperty -Path $root -ErrorAction SilentlyContinue | ForEach-Object {
            $displayIcon = [string]$_.DisplayIcon
            if ([string]::IsNullOrWhiteSpace($displayIcon)) { return }
            # DisplayIcon suele ser "C:\ruta\app.exe",0. Se descarta el índice de recurso.
            $candidate = $displayIcon.Trim()
            if ($candidate -match '^\s*"([^"]+)"\s*(?:,\s*-?\d+)?\s*$') {
                $candidate = $Matches[1]
            } else {
                $candidate = $candidate -replace ',\s*-?\d+\s*$', ''
                $candidate = $candidate.Trim().Trim('"')
            }
            Add-Candidate ([string]$_.DisplayName) $candidate "uninstall-registry"
        }
    }
}

$manifestPath = Join-Path $resolvedOutput "manifest.csv"
$manifest | Export-Csv -LiteralPath $manifestPath -NoTypeInformation -Encoding UTF8

$success = @($manifest | Where-Object status -eq "extracted").Count
$failed = @($manifest | Where-Object status -eq "failed").Count
Write-Host ""
Write-Host "Iconos extraídos: $success"
Write-Host "Extracciones fallidas: $failed"
Write-Host "Directorio: $resolvedOutput"
Write-Host "Inventario: $manifestPath"
Write-Host ""
Write-Host "Revisa los .ico antes de incorporarlos: algunos ejecutables contienen iconos genéricos,"
Write-Host "de instalador o de producto auxiliar. No se modifica ningún recurso de Libreta."
