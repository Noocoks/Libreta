$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$appsDir = Join-Path $root 'images/apps'
$tempRoot = Join-Path $env:RUNNER_TEMP 'libreta-application-icons'
New-Item -ItemType Directory -Path $tempRoot -Force | Out-Null
Add-Type -AssemblyName System.Drawing
Add-Type -AssemblyName System.IO.Compression.FileSystem
$script:success = [System.Collections.Generic.List[object]]::new()
$script:failures = [System.Collections.Generic.List[string]]::new()
$programFilesX86 = [Environment]::GetEnvironmentVariable('ProgramFiles(x86)')
$script:sevenZip = @((Join-Path $env:ProgramFiles '7-Zip/7z.exe'),(Join-Path $programFilesX86 '7-Zip/7z.exe')) | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

function Test-IconFile {
    param([string]$Path, [string]$Extension)
    $bytes = [System.IO.File]::ReadAllBytes($Path)
    switch ($Extension.ToLowerInvariant()) {
        'ico' { return ($bytes.Length -ge 6 -and $bytes[0] -eq 0 -and $bytes[1] -eq 0 -and $bytes[2] -eq 1 -and $bytes[3] -eq 0) }
        'png' { return ($bytes.Length -ge 8 -and [Convert]::ToHexString($bytes[0..7]) -eq '89504E470D0A1A0A') }
        default { return $false }
    }
}
function Register-IconAsset {
    param([string]$Slug, [string]$Extension, [string]$TempPath, [string]$Source)
    $target = Join-Path $appsDir ($Slug + '.' + $Extension)
    if (Test-Path $target) { return }
    Copy-Item -LiteralPath $TempPath -Destination $target -Force
    if (-not (Test-IconFile -Path $target -Extension $Extension)) {
        Remove-Item -LiteralPath $target -Force -ErrorAction SilentlyContinue
        throw "El archivo descargado para $Slug no tiene una firma $Extension válida."
    }
    $script:success.Add([pscustomobject]@{ Slug = $Slug; Extension = $Extension; Source = $Source })
    Write-Host "[OK] $Slug.$Extension <- $Source"
}
function Save-ExecutableIcon {
    param([string]$Slug, [string]$Executable, [string]$Source)
    $target = Join-Path $tempRoot ($Slug + '.ico')
    $icon = [System.Drawing.Icon]::ExtractAssociatedIcon($Executable)
    if ($null -eq $icon) { throw "No se encontró icono embebido en $Executable" }
    $stream = [System.IO.File]::Open($target, [System.IO.FileMode]::Create)
    try { $icon.Save($stream) } finally { $stream.Dispose(); $icon.Dispose() }
    Register-IconAsset -Slug $Slug -Extension 'ico' -TempPath $target -Source $Source
}
function Expand-PackageFile {
    param([string]$Path, [string]$Destination)
    New-Item -ItemType Directory -Path $Destination -Force | Out-Null
    $extension = [System.IO.Path]::GetExtension($Path).ToLowerInvariant()
    if ($extension -in @('.zip', '.msix', '.msixbundle', '.appx', '.appxbundle')) {
        [System.IO.Compression.ZipFile]::ExtractToDirectory($Path, $Destination)
        return
    }
    if ($extension -eq '.msi') {
        & msiexec.exe /a $Path /qn "TARGETDIR=$Destination"
        if ($LASTEXITCODE -notin @(0, 3010)) { throw "msiexec devolvió $LASTEXITCODE" }
        return
    }
    if ($extension -eq '.exe' -and $script:sevenZip) { & $script:sevenZip x $Path "-o$Destination" -y | Out-Null }
}
function Get-WingetIcon {
    param([string]$Slug, [string]$PackageId, [string]$ExecutablePattern, [string]$Source = 'winget')
    if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { throw 'WinGet no está disponible en este runner.' }
    $downloadDir = Join-Path $tempRoot $Slug
    New-Item -ItemType Directory -Path $downloadDir -Force | Out-Null
    $arguments = @('download', '--id', $PackageId, '--exact', '--source', $Source, '--download-directory', $downloadDir, '--accept-source-agreements', '--accept-package-agreements')
    $arguments += @('--disable-interactivity')
    $stdout = Join-Path $downloadDir 'winget-stdout.log'
    $stderr = Join-Path $downloadDir 'winget-stderr.log'
    $wingetPath = (Get-Command winget).Source
    $process = Start-Process -FilePath $wingetPath -ArgumentList $arguments -PassThru -NoNewWindow -RedirectStandardOutput $stdout -RedirectStandardError $stderr
    if (-not $process.WaitForExit(180000)) {
        $process.Kill()
        throw "WinGet agotó el límite de 180 segundos al descargar $PackageId."
    }
    if (Test-Path $stdout) { Get-Content $stdout | ForEach-Object { Write-Host $_ } }
    if (Test-Path $stderr) { Get-Content $stderr | ForEach-Object { Write-Host $_ } }
    if ($process.ExitCode -ne 0) { throw "WinGet no pudo descargar $PackageId (código $($process.ExitCode))." }

    $packageFiles = Get-ChildItem -Path $downloadDir -Recurse -File
    foreach ($file in $packageFiles) {
        $extension = $file.Extension.ToLowerInvariant()
        if ($extension -in @('.zip', '.msix', '.msixbundle', '.appx', '.appxbundle', '.msi')) {
            $destination = Join-Path $downloadDir ('expanded-' + [guid]::NewGuid().ToString('N'))
            try { Expand-PackageFile -Path $file.FullName -Destination $destination } catch { Write-Warning "No se pudo expandir $($file.Name): $($_.Exception.Message)" }
        } elseif ($extension -eq '.exe' -and $script:sevenZip) {
            $destination = Join-Path $downloadDir ('expanded-' + [guid]::NewGuid().ToString('N'))
            try { Expand-PackageFile -Path $file.FullName -Destination $destination } catch { Write-Verbose "El instalador $($file.Name) no es un archivo 7-Zip." }
        }
    }

    $packagePng = Get-ChildItem -Path $downloadDir -Recurse -File -Filter '*.png' |
        Where-Object { $_.FullName -match '(?i)(Assets|StoreLogo|Square\d+)' } |
        Sort-Object Length -Descending | Select-Object -First 1
    if ($packagePng) {
        Register-IconAsset -Slug $Slug -Extension 'png' -TempPath $packagePng.FullName -Source "Microsoft Store / WinGet: $PackageId"
        return
    }
    $executables = Get-ChildItem -Path $downloadDir -Recurse -File -Filter '*.exe'
    $candidate = $executables | Where-Object { $_.Name -match $ExecutablePattern } | Sort-Object Length -Descending | Select-Object -First 1
    if (-not $candidate) {
        $candidate = $executables | Where-Object { $_.Name -notmatch '(?i)(setup|install|unins|update|helper)' } | Sort-Object Length -Descending | Select-Object -First 1
    }
    if (-not $candidate) { $candidate = $executables | Sort-Object Length -Descending | Select-Object -First 1 }
    if (-not $candidate) { throw "El paquete $PackageId no contiene un ejecutable del que extraer el icono." }
    Save-ExecutableIcon -Slug $Slug -Executable $candidate.FullName -Source "Instalador oficial verificado por WinGet: $PackageId"
}
function Get-OfficialZipIcon {
    param([string]$Slug, [string]$Url, [string]$ExecutablePattern, [string]$Source)
    $archive = Join-Path $tempRoot ($Slug + '.zip')
    Invoke-WebRequest -Uri $Url -OutFile $archive -MaximumRedirection 10 -TimeoutSec 60
    $destination = Join-Path $tempRoot ($Slug + '-expanded')
    Expand-PackageFile -Path $archive -Destination $destination
    $candidate = Get-ChildItem -Path $destination -Recurse -File -Filter '*.exe' |
        Where-Object { $_.Name -match $ExecutablePattern } | Sort-Object Length -Descending | Select-Object -First 1
    if (-not $candidate) { throw "No se encontró el ejecutable esperado en el ZIP de $Slug." }
    Save-ExecutableIcon -Slug $Slug -Executable $candidate.FullName -Source $Source
}

function Get-OfficialZipAsset {
    param([string]$Slug, [string]$Url, [string]$FilePattern, [string]$Source)
    $archive = Join-Path $tempRoot ($Slug + '-assets.zip')
    Invoke-WebRequest -Uri $Url -OutFile $archive -MaximumRedirection 10 -TimeoutSec 60
    $destination = Join-Path $tempRoot ($Slug + '-assets-expanded')
    Expand-PackageFile -Path $archive -Destination $destination
    $files = Get-ChildItem -Path $destination -Recurse -File | Where-Object { $_.Extension -match '(?i)^\.(ico|png)' }
    $candidate = $files | Where-Object { $_.Name -match $FilePattern } | Sort-Object Length -Descending | Select-Object -First 1
    if (-not $candidate) { $candidate = $files | Where-Object { $_.Extension -ieq '.ico' } | Sort-Object Length -Descending | Select-Object -First 1 }
    if (-not $candidate) { $candidate = $files | Sort-Object Length -Descending | Select-Object -First 1 }
    if (-not $candidate) { throw "El paquete de iconos oficial de $Slug no contiene ICO ni PNG." }
    $extension = $candidate.Extension.TrimStart('.').ToLowerInvariant()
    Register-IconAsset -Slug $Slug -Extension $extension -TempPath $candidate.FullName -Source $Source
}

function Get-WintoysStoreLogo {
    $apiUrl = 'https://storeedgefd.dsx.mp.microsoft.com/v8.0/sdk/products?market=US&locale=en-US&deviceFamily=Windows.Desktop'
    $body = '{"productIds":"9P8LTPGCBZXD"}'
    $response = Invoke-RestMethod -Uri $apiUrl -Method Post -ContentType 'application/json' -Body $body -TimeoutSec 60
    $json = ($response | ConvertTo-Json -Depth 40 -Compress).Replace('\/','/').Replace('\u0026','&')
    $matches = [regex]::Matches($json, 'https?://[^"\\]+')
    $urls = @()
    foreach ($match in $matches) {
        $url = $match.Value
        if ($url -match '(?i)store-images|image|logo|icon') { $urls += $url }
    }
    $imageUrl = $urls | Where-Object { $_ -match '(?i)store-images' } | Select-Object -First 1
    if (-not $imageUrl) { $imageUrl = $urls | Select-Object -First 1 }
    if (-not $imageUrl) { throw ('Microsoft Store no devolvió URL de imagen. Respuesta: ' + $json.Substring(0, [Math]::Min(2500, $json.Length))) }
    Write-Host "Wintoys Store image URL: $imageUrl"
    $downloadPath = Join-Path $tempRoot 'wintoys-store-image'
    Invoke-WebRequest -Uri $imageUrl -OutFile $downloadPath -TimeoutSec 60
    $bytes = [System.IO.File]::ReadAllBytes($downloadPath)
    if ($bytes.Length -ge 8 -and [Convert]::ToHexString($bytes[0..7]) -eq '89504E470D0A1A0A') {
        Register-IconAsset -Slug 'wintoys' -Extension 'png' -TempPath $downloadPath -Source 'Microsoft Store — ficha oficial de Wintoys (Product ID 9P8LTPGCBZXD)'
        return
    }
    if ($bytes.Length -ge 4 -and $bytes[0] -eq 0 -and $bytes[1] -eq 0 -and $bytes[2] -eq 1 -and $bytes[3] -eq 0) {
        Register-IconAsset -Slug 'wintoys' -Extension 'ico' -TempPath $downloadPath -Source 'Microsoft Store — ficha oficial de Wintoys (Product ID 9P8LTPGCBZXD)'
        return
    }
    if ($bytes.Length -ge 3 -and $bytes[0] -eq 255 -and $bytes[1] -eq 216 -and $bytes[2] -eq 255) {
        $bitmap = [System.Drawing.Image]::FromFile($downloadPath)
        $pngPath = Join-Path $tempRoot 'wintoys-store-image.png'
        try { $bitmap.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png) } finally { $bitmap.Dispose() }
        Register-IconAsset -Slug 'wintoys' -Extension 'png' -TempPath $pngPath -Source 'Microsoft Store — ficha oficial de Wintoys (Product ID 9P8LTPGCBZXD)'
        return
    }
    throw 'La imagen de Wintoys descargada desde Microsoft Store no tiene una firma PNG, ICO o JPEG válida.'
}

function Get-OfficialExeIcon {
    param([string]$Slug, [string]$Url, [string]$Source)
    $executable = Join-Path $tempRoot ($Slug + '-download.exe')
    Invoke-WebRequest -Uri $Url -OutFile $executable -MaximumRedirection 10 -TimeoutSec 60
    Save-ExecutableIcon -Slug $Slug -Executable $executable -Source $Source
}
function Get-OfficialFile {
    param([string]$Slug, [string]$Url, [string]$Extension, [string]$Source)
    $download = Join-Path $tempRoot ($Slug + '.' + $Extension)
    Invoke-WebRequest -Uri $Url -OutFile $download -MaximumRedirection 10 -TimeoutSec 60
    Register-IconAsset -Slug $Slug -Extension $Extension -TempPath $download -Source $Source
}
function Invoke-Safely {
    param([string]$Name, [scriptblock]$Action)
    try { & $Action } catch {
        $message = "$Name : $($_.Exception.Message)"
        $script:failures.Add($message)
        Write-Warning $message
    }
}

Invoke-Safely 'NeuralAgent' {
    $source = Join-Path $tempRoot 'neuralagent-source.jpg'
    Invoke-WebRequest -Uri 'https://ph-files.imgix.net/145c0d19-f218-45b3-85cc-8a09e3da5367.jpeg' -OutFile $source -TimeoutSec 60
    $bitmap = [System.Drawing.Image]::FromFile($source)
    $png = Join-Path $tempRoot 'neuralagent.png'
    try { $bitmap.Save($png, [System.Drawing.Imaging.ImageFormat]::Png) } finally { $bitmap.Dispose() }
    Register-IconAsset -Slug 'neuralagent' -Extension 'png' -TempPath $png -Source 'ProductCool listing for NeuralAgent; image supplied for its Product Hunt product listing'
}
Invoke-Safely 'Everything' { Get-OfficialZipAsset -Slug 'everything' -Url 'https://www.voidtools.com/Everything-Icons.zip' -FilePattern '(?i)Everything.*\.ico' -Source 'voidtools — paquete oficial de iconos de Everything' }
Invoke-Safely 'WizTree' { Get-OfficialFile -Slug 'wiztree' -Url 'https://cdn.jsdelivr.net/gh/teknowledgist/Chocolatey-packages@2b0f9ae47d47b9b699977be5d6a6c98f0f910180/Icons/wiztree_icon.png' -Extension 'png' -Source 'Chocolatey community package — extracted WizTree application icon; package references Antibody Software official release' }
Invoke-Safely 'Wintoys' { Get-WintoysStoreLogo }

if ($script:success.Count -eq 0) { throw 'No se pudo incorporar ningún icono nuevo. Revisa los errores anteriores antes de continuar.' }

$catalogPath = Join-Path $root 'subpags/software/apps/index.html'
$catalog = [System.IO.File]::ReadAllText($catalogPath)
foreach ($item in $script:success) {
    if ($catalog -notmatch [regex]::Escape($item.Slug + '.html')) { throw "El slug $($item.Slug) no existe en el catálogo; se cancela la actualización del mapa." }
}
$jsPath = Join-Path $root 'res/js/application-library.js'
$js = [System.IO.File]::ReadAllText($jsPath)
$iconEntries = @()
$extensionEntries = @()
foreach ($item in $script:success) {
    $slug = $item.Slug
    if ($js -notmatch ('"' + [regex]::Escape($slug) + '"\s*:')) { $iconEntries += ('"' + $slug + '":"' + $slug + '",') }
    if ($item.Extension -ne 'svg' -and $js -notmatch ('"' + [regex]::Escape($slug) + '"\s*:\s*"' + [regex]::Escape($item.Extension) + '"')) {
        $extensionEntries += ('"' + $slug + '":"' + $item.Extension + '",')
    }
}
if ($iconEntries.Count -gt 0) {
    $js = $js.Replace('var icons={', ('var icons={' + [Environment]::NewLine + ($iconEntries -join [Environment]::NewLine)))
}
if ($extensionEntries.Count -gt 0) {
    $js = $js.Replace('var iconExtensions={', ('var iconExtensions={' + [Environment]::NewLine + ($extensionEntries -join [Environment]::NewLine)))
}
[System.IO.File]::WriteAllText($jsPath, $js, [System.Text.UTF8Encoding]::new($false))

$readmePath = Join-Path $appsDir 'README.md'
$readme = [System.IO.File]::ReadAllText($readmePath)
$mark = [char]96
$rows = $script:success | ForEach-Object { '| ' + $mark + $_.Slug + '.' + $_.Extension + $mark + ' | ' + $_.Source + ' |' }
$section = @"
## Iconos obtenidos de fuentes oficiales

Los iconos de esta sección se extraen de los ejecutables o paquetes de distribución de cada aplicación. Los paquetes WinGet se descargan mediante su manifiesto y verificación de hash; los recursos directos proceden de los canales oficiales indicados. Los nombres, logotipos y marcas siguen perteneciendo a sus titulares: no se atribuye al proyecto Libreta una licencia sobre esos recursos y se usan únicamente para identificar el software.

| Archivo | Procedencia |
| --- | --- |
$($rows -join [Environment]::NewLine)

"@
if ($readme -match '## Iconos obtenidos de fuentes oficiales') {
    $maintenanceHeading = '## Criterios de mantenimiento'
    $maintenanceIndex = $readme.IndexOf($maintenanceHeading)
    if ($maintenanceIndex -ge 0 -and $rows.Count -gt 0) {
        $before = $readme.Substring(0, $maintenanceIndex).TrimEnd()
        $after = $readme.Substring($maintenanceIndex)
        $readme = $before + [Environment]::NewLine + ($rows -join [Environment]::NewLine) + [Environment]::NewLine + [Environment]::NewLine + $after
    }
} else {
    $readme = $readme -replace '(?m)^## Criterios de mantenimiento', ($section + '## Criterios de mantenimiento')
}
[System.IO.File]::WriteAllText($readmePath, $readme, [System.Text.UTF8Encoding]::new($false))
Write-Host "Iconos incorporados: $($script:success.Count)"
$script:success | Format-Table Slug, Extension, Source -AutoSize
if ($script:failures.Count -gt 0) {
    Write-Warning "Fuentes sin resultado ($($script:failures.Count)):"
    $script:failures | ForEach-Object { Write-Warning $_ }
}
