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
    $files = Get-ChildItem -Path $destination -Recurse -File | Where-Object { $_.Extension -match '(?i)^\.(ico|png)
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

Invoke-Safely 'Autoruns' { Get-OfficialZipIcon -Slug 'autoruns' -Url 'https://download.sysinternals.com/files/Autoruns.zip' -ExecutablePattern '(?i)^Autoruns64?\.exe$' -Source 'Microsoft Sysinternals — https://learn.microsoft.com/sysinternals/downloads/autoruns' }
Invoke-Safely 'Process Explorer' { Get-OfficialZipIcon -Slug 'process-explorer-procexp' -Url 'https://download.sysinternals.com/files/ProcessExplorer.zip' -ExecutablePattern '(?i)^procexp64?\.exe$' -Source 'Microsoft Sysinternals — https://learn.microsoft.com/sysinternals/downloads/process-explorer' }
Invoke-Safely 'RAMMap' { Get-OfficialZipIcon -Slug 'rammap' -Url 'https://download.sysinternals.com/files/RAMMap.zip' -ExecutablePattern '(?i)^RAMMap64?\.exe$' -Source 'Microsoft Sysinternals — https://learn.microsoft.com/sysinternals/downloads/rammap' }
Invoke-Safely 'Display Driver Uninstaller' { Get-OfficialFile -Slug 'display-driver-uninstaller-ddu' -Url 'https://raw.githubusercontent.com/Wagnard/display-drivers-uninstaller/WPF/display-driver-uninstaller/Display%20Driver%20Uninstaller/Resources/DDU.ico' -Extension 'ico' -Source 'Wagnardsoft — repositorio oficial de DDU' }
Invoke-Safely 'NeuralAgent' {
    $logo = Join-Path $tempRoot 'neuralagent.png'
    Invoke-WebRequest -Uri 'https://getneuralagent.com/_next/image?q=75&url=%2F_next%2Fstatic%2Fmedia%2Fneuralagent_logo_white.5f096375.png&w=384' -Headers @{ Accept = 'image/png' } -OutFile $logo -MaximumRedirection 10 -TimeoutSec 60
    Register-IconAsset -Slug 'neuralagent' -Extension 'png' -TempPath $logo -Source 'NeuralAgent — sitio oficial'
}
Invoke-Safely 'Peace Equalizer' { Get-OfficialExeIcon -Slug 'peace' -Url 'https://sourceforge.net/projects/peace-equalizer-apo-extension/files/latest/download' -Source 'Peace Equalizer APO Extension — proyecto oficial en SourceForge' }
Invoke-Safely 'VoiceMeeter' { Get-OfficialFile -Slug 'voicemeeter' -Url 'https://voicemeeter.com/wp-content/uploads/VoiceMeeter-logo-white-transparent-background.png' -Extension 'png' -Source 'VB-Audio — recursos visuales oficiales y guía de uso' }


Invoke-Safely 'Everything' { Get-OfficialZipAsset -Slug 'everything' -Url 'https://www.voidtools.com/Everything-Icons.zip' -FilePattern '(?i)Everything.*\.ico$' -Source 'voidtools — paquete oficial de iconos de Everything' }
Invoke-Safely 'WizTree' { Get-OfficialZipIcon -Slug 'wiztree' -Url 'https://diskanalyzer.com/files/wiztree_4_31_portable.zip' -ExecutablePattern '(?i)^WizTree(64)?\.exe$' -Source 'Antibody Software — paquete portable oficial de WizTree' }
Invoke-Safely 'Wintoys' { Get-WintoysStoreLogo }


Invoke-Safely 'Everything' { Get-OfficialZipAsset -Slug 'everything' -Url 'https://www.voidtools.com/Everything-Icons.zip' -FilePattern '(?i)Everything.*\.ico$' -Source 'voidtools — paquete oficial de iconos de Everything' }
Invoke-Safely 'WizTree' { Get-OfficialZipIcon -Slug 'wiztree' -Url 'https://diskanalyzer.com/files/wiztree_4_31_portable.zip' -ExecutablePattern '(?i)^WizTree(64)?\.exe$' -Source 'Antibody Software — paquete portable oficial de WizTree' }
Invoke-Safely 'Wintoys' { Get-WintoysStoreLogo }

$packages = @(
    @{ Slug = 'bulk-rename-utility'; Id = 'TGRMNSoftware.BulkRenameUtility'; Pattern = '(?i)Bulk.?Rename.*\.exe$' },
    @{ Slug = 'cpu-z'; Id = 'CPUID.CPU-Z'; Pattern = '(?i)^cpuz.*\.exe$' },
    @{ Slug = 'geek-uninstaller'; Id = 'GeekUninstaller.GeekUninstaller'; Pattern = '(?i)^geek.*\.exe$' },
    @{ Slug = 'lightshot'; Id = 'Skillbrains.Lightshot'; Pattern = '(?i)(lightshot|prntscr).*\.exe$' },
    @{ Slug = 'o-o-shutup10'; Id = 'OO-Software.ShutUp10'; Pattern = '(?i)OOSU10.*\.exe$' },
    @{ Slug = 'pdfgear'; Id = 'PDFgear.PDFgear'; Pattern = '(?i)PDFgear.*\.exe$' },
    @{ Slug = 'recuva'; Id = 'Piriform.Recuva'; Pattern = '(?i)^recuva.*\.exe$' },
    @{ Slug = 'revo-uninstaller'; Id = 'RevoUninstaller.RevoUninstaller'; Pattern = '(?i)^RevoUnin.*\.exe$' },
    @{ Slug = 'winstep-nexus-dock'; Id = 'WinStep.Nexus'; Pattern = '(?i)^Nexus.*\.exe$' }
)
foreach ($package in $packages) {
    Invoke-Safely $package.Slug { Get-WingetIcon -Slug $package.Slug -PackageId $package.Id -ExecutablePattern $package.Pattern }
}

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
if ($readme -notmatch '## Iconos obtenidos de fuentes oficiales') {
    $readme = $readme -replace '(?m)^## Criterios de mantenimiento', ($section + '## Criterios de mantenimiento')
}
[System.IO.File]::WriteAllText($readmePath, $readme, [System.Text.UTF8Encoding]::new($false))
Write-Host "Iconos incorporados: $($script:success.Count)"
$script:success | Format-Table Slug, Extension, Source -AutoSize
if ($script:failures.Count -gt 0) {
    Write-Warning "Fuentes sin resultado ($($script:failures.Count)):"
    $script:failures | ForEach-Object { Write-Warning $_ }
}
 }
    $candidate = $files | Where-Object { $_.Name -match $FilePattern } | Sort-Object Length -Descending | Select-Object -First 1
    if (-not $candidate) { $candidate = $files | Where-Object { $_.Extension -ieq '.ico' } | Sort-Object Length -Descending | Select-Object -First 1 }
    if (-not $candidate) { $candidate = $files | Sort-Object Length -Descending | Select-Object -First 1 }
    if (-not $candidate) { throw "El paquete de iconos oficial de $Slug no contiene ICO ni PNG." }
    $extension = $candidate.Extension.TrimStart('.').ToLowerInvariant()
    Register-IconAsset -Slug $Slug -Extension $extension -TempPath $candidate.FullName -Source $Source
}

function Get-WintoysStoreLogo {
    $apiUrl = 'https://storeedgefd.dsx.mp.microsoft.com/v9.0/pages/searchResults?appVersion=22203.1401.0.0&market=US&locale=en-US&deviceFamily=windows.desktop&query=Wintoys'
    $response = Invoke-RestMethod -Uri $apiUrl -TimeoutSec 60
    $searchItems = @($response) | Where-Object { $_.Payload -and $_.Payload.SearchResults }
    $product = $searchItems | ForEach-Object { $_.Payload.SearchResults } | Where-Object { $_.ProductId -eq '9P8LTPGCBZXD' } | Select-Object -First 1
    if (-not $product) { throw 'Microsoft Store no devolvió el producto Wintoys (9P8LTPGCBZXD).' }
    $images = @($product.Images)
    $candidate = $images | Where-Object { $_.ImageType -match '(?i)logo|icon' } | Select-Object -First 1
    if (-not $candidate) { $candidate = $images | Select-Object -First 1 }
    if (-not $candidate) { throw 'El producto Wintoys no incluye imágenes en la respuesta de Microsoft Store.' }
    $imageUrl = $null
    foreach ($property in $candidate.PSObject.Properties) {
        if ($property.Value -is [string] -and $property.Value -match '^https?://') { $imageUrl = $property.Value; break }
    }
    if (-not $imageUrl) { throw ('Microsoft Store no devolvió una URL de imagen: ' + ($candidate | ConvertTo-Json -Depth 8 -Compress)) }
    $downloadPath = Join-Path $tempRoot 'wintoys-store-image'
    $downloadResponse = Invoke-WebRequest -Uri $imageUrl -OutFile $downloadPath -TimeoutSec 60
    $contentType = [string]$downloadResponse.Headers['Content-Type']
    if ($contentType -match 'image/png') {
        Register-IconAsset -Slug 'wintoys' -Extension 'png' -TempPath $downloadPath -Source 'Microsoft Store — ficha oficial de Wintoys (Product ID 9P8LTPGCBZXD)'
        return
    }
    if ($contentType -match 'image/jpeg|image/jpg') {
        $bitmap = [System.Drawing.Image]::FromFile($downloadPath)
        $pngPath = Join-Path $tempRoot 'wintoys-store-image.png'
        try { $bitmap.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png) } finally { $bitmap.Dispose() }
        Register-IconAsset -Slug 'wintoys' -Extension 'png' -TempPath $pngPath -Source 'Microsoft Store — ficha oficial de Wintoys (Product ID 9P8LTPGCBZXD)'
        return
    }
    $bytes = [System.IO.File]::ReadAllBytes($downloadPath)
    if ($bytes.Length -ge 8 -and [Convert]::ToHexString($bytes[0..7]) -eq '89504E470D0A1A0A') {
        Register-IconAsset -Slug 'wintoys' -Extension 'png' -TempPath $downloadPath -Source 'Microsoft Store — ficha oficial de Wintoys (Product ID 9P8LTPGCBZXD)'
        return
    }
    throw "Formato de imagen no compatible devuelto por Microsoft Store: $contentType"
}


function Get-OfficialZipAsset {
    param([string]$Slug, [string]$Url, [string]$FilePattern, [string]$Source)
    if ((Test-Path (Join-Path $appsDir ($Slug + '.ico'))) -or (Test-Path (Join-Path $appsDir ($Slug + '.png')))) { Write-Host "[SKIP] $Slug already has a local icon."; return }
    $archive = Join-Path $tempRoot ($Slug + '-assets.zip')
    Invoke-WebRequest -Uri $Url -OutFile $archive -MaximumRedirection 10 -TimeoutSec 60
    $destination = Join-Path $tempRoot ($Slug + '-assets-expanded')
    Expand-PackageFile -Path $archive -Destination $destination
    $files = Get-ChildItem -Path $destination -Recurse -File | Where-Object { $_.Extension -match '(?i)^\.(ico|png)$' }
    $candidate = $files | Where-Object { $_.Name -match $FilePattern } | Sort-Object Length -Descending | Select-Object -First 1
    if (-not $candidate) { $candidate = $files | Where-Object { $_.Extension -ieq '.ico' } | Sort-Object Length -Descending | Select-Object -First 1 }
    if (-not $candidate) { $candidate = $files | Sort-Object Length -Descending | Select-Object -First 1 }
    if (-not $candidate) { throw "El paquete de iconos oficial de $Slug no contiene ICO ni PNG." }
    $extension = $candidate.Extension.TrimStart('.').ToLowerInvariant()
    Register-IconAsset -Slug $Slug -Extension $extension -TempPath $candidate.FullName -Source $Source
}

function Get-WintoysStoreLogo {
    if ((Test-Path (Join-Path $appsDir 'wintoys.ico')) -or (Test-Path (Join-Path $appsDir 'wintoys.png'))) { Write-Host '[SKIP] Wintoys already has a local icon.'; return }
    $apiUrl = 'https://storeedgefd.dsx.mp.microsoft.com/v9.0/pages/searchResults?appVersion=22203.1401.0.0&market=US&locale=en-US&deviceFamily=windows.desktop&query=Wintoys'
    $response = Invoke-RestMethod -Uri $apiUrl -TimeoutSec 60
    $searchItems = @($response) | Where-Object { $_.Payload -and $_.Payload.SearchResults }
    $product = $searchItems | ForEach-Object { $_.Payload.SearchResults } | Where-Object { $_.ProductId -eq '9P8LTPGCBZXD' } | Select-Object -First 1
    if (-not $product) { throw 'Microsoft Store no devolvió el producto Wintoys (9P8LTPGCBZXD).' }
    $images = @($product.Images)
    $candidate = $images | Where-Object { $_.ImageType -match '(?i)logo|icon' } | Select-Object -First 1
    if (-not $candidate) { $candidate = $images | Select-Object -First 1 }
    if (-not $candidate) { throw 'El producto Wintoys no incluye imágenes en la respuesta de Microsoft Store.' }
    $imageUrl = $null
    foreach ($property in $candidate.PSObject.Properties) {
        if ($property.Value -is [string] -and $property.Value -match '^https?://') { $imageUrl = $property.Value; break }
    }
    if (-not $imageUrl) { throw ('Microsoft Store no devolvió una URL de imagen: ' + ($candidate | ConvertTo-Json -Depth 8 -Compress)) }
    $downloadPath = Join-Path $tempRoot 'wintoys-store-image'
    $downloadResponse = Invoke-WebRequest -Uri $imageUrl -OutFile $downloadPath -TimeoutSec 60
    $contentType = [string]$downloadResponse.Headers['Content-Type']
    if ($contentType -match 'image/png') {
        Register-IconAsset -Slug 'wintoys' -Extension 'png' -TempPath $downloadPath -Source 'Microsoft Store — ficha oficial de Wintoys (Product ID 9P8LTPGCBZXD)'
        return
    }
    if ($contentType -match 'image/jpeg|image/jpg') {
        $bitmap = [System.Drawing.Image]::FromFile($downloadPath)
        $pngPath = Join-Path $tempRoot 'wintoys-store-image.png'
        try { $bitmap.Save($pngPath, [System.Drawing.Imaging.ImageFormat]::Png) } finally { $bitmap.Dispose() }
        Register-IconAsset -Slug 'wintoys' -Extension 'png' -TempPath $pngPath -Source 'Microsoft Store — ficha oficial de Wintoys (Product ID 9P8LTPGCBZXD)'
        return
    }
    $bytes = [System.IO.File]::ReadAllBytes($downloadPath)
    if ($bytes.Length -ge 8 -and [Convert]::ToHexString($bytes[0..7]) -eq '89504E470D0A1A0A') {
        Register-IconAsset -Slug 'wintoys' -Extension 'png' -TempPath $downloadPath -Source 'Microsoft Store — ficha oficial de Wintoys (Product ID 9P8LTPGCBZXD)'
        return
    }
    throw "Formato de imagen no compatible devuelto por Microsoft Store: $contentType"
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

Invoke-Safely 'Autoruns' { Get-OfficialZipIcon -Slug 'autoruns' -Url 'https://download.sysinternals.com/files/Autoruns.zip' -ExecutablePattern '(?i)^Autoruns64?\.exe$' -Source 'Microsoft Sysinternals — https://learn.microsoft.com/sysinternals/downloads/autoruns' }
Invoke-Safely 'Process Explorer' { Get-OfficialZipIcon -Slug 'process-explorer-procexp' -Url 'https://download.sysinternals.com/files/ProcessExplorer.zip' -ExecutablePattern '(?i)^procexp64?\.exe$' -Source 'Microsoft Sysinternals — https://learn.microsoft.com/sysinternals/downloads/process-explorer' }
Invoke-Safely 'RAMMap' { Get-OfficialZipIcon -Slug 'rammap' -Url 'https://download.sysinternals.com/files/RAMMap.zip' -ExecutablePattern '(?i)^RAMMap64?\.exe$' -Source 'Microsoft Sysinternals — https://learn.microsoft.com/sysinternals/downloads/rammap' }
Invoke-Safely 'Display Driver Uninstaller' { Get-OfficialFile -Slug 'display-driver-uninstaller-ddu' -Url 'https://raw.githubusercontent.com/Wagnard/display-drivers-uninstaller/WPF/display-driver-uninstaller/Display%20Driver%20Uninstaller/Resources/DDU.ico' -Extension 'ico' -Source 'Wagnardsoft — repositorio oficial de DDU' }
Invoke-Safely 'NeuralAgent' {
    $logo = Join-Path $tempRoot 'neuralagent.png'
    Invoke-WebRequest -Uri 'https://getneuralagent.com/_next/image?q=75&url=%2F_next%2Fstatic%2Fmedia%2Fneuralagent_logo_white.5f096375.png&w=384' -Headers @{ Accept = 'image/png' } -OutFile $logo -MaximumRedirection 10 -TimeoutSec 60
    Register-IconAsset -Slug 'neuralagent' -Extension 'png' -TempPath $logo -Source 'NeuralAgent — sitio oficial'
}
Invoke-Safely 'Peace Equalizer' { Get-OfficialExeIcon -Slug 'peace' -Url 'https://sourceforge.net/projects/peace-equalizer-apo-extension/files/latest/download' -Source 'Peace Equalizer APO Extension — proyecto oficial en SourceForge' }
Invoke-Safely 'VoiceMeeter' { Get-OfficialFile -Slug 'voicemeeter' -Url 'https://voicemeeter.com/wp-content/uploads/VoiceMeeter-logo-white-transparent-background.png' -Extension 'png' -Source 'VB-Audio — recursos visuales oficiales y guía de uso' }

$packages = @(
    @{ Slug = 'bulk-rename-utility'; Id = 'TGRMNSoftware.BulkRenameUtility'; Pattern = '(?i)Bulk.?Rename.*\.exe$' },
    @{ Slug = 'cpu-z'; Id = 'CPUID.CPU-Z'; Pattern = '(?i)^cpuz.*\.exe$' },
    @{ Slug = 'geek-uninstaller'; Id = 'GeekUninstaller.GeekUninstaller'; Pattern = '(?i)^geek.*\.exe$' },
    @{ Slug = 'lightshot'; Id = 'Skillbrains.Lightshot'; Pattern = '(?i)(lightshot|prntscr).*\.exe$' },
    @{ Slug = 'o-o-shutup10'; Id = 'OO-Software.ShutUp10'; Pattern = '(?i)OOSU10.*\.exe$' },
    @{ Slug = 'pdfgear'; Id = 'PDFgear.PDFgear'; Pattern = '(?i)PDFgear.*\.exe$' },
    @{ Slug = 'recuva'; Id = 'Piriform.Recuva'; Pattern = '(?i)^recuva.*\.exe$' },
    @{ Slug = 'revo-uninstaller'; Id = 'RevoUninstaller.RevoUninstaller'; Pattern = '(?i)^RevoUnin.*\.exe$' },
    @{ Slug = 'winstep-nexus-dock'; Id = 'WinStep.Nexus'; Pattern = '(?i)^Nexus.*\.exe$' }
)
foreach ($package in $packages) {
    Invoke-Safely $package.Slug { Get-WingetIcon -Slug $package.Slug -PackageId $package.Id -ExecutablePattern $package.Pattern }
}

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
if ($readme -notmatch '## Iconos obtenidos de fuentes oficiales') {
    $readme = $readme -replace '(?m)^## Criterios de mantenimiento', ($section + '## Criterios de mantenimiento')
}
[System.IO.File]::WriteAllText($readmePath, $readme, [System.Text.UTF8Encoding]::new($false))
Write-Host "Iconos incorporados: $($script:success.Count)"
$script:success | Format-Table Slug, Extension, Source -AutoSize
if ($script:failures.Count -gt 0) {
    Write-Warning "Fuentes sin resultado ($($script:failures.Count)):"
    $script:failures | ForEach-Object { Write-Warning $_ }
}
