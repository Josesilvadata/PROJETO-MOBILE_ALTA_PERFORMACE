$ErrorActionPreference = "Stop"

$backup = ".\database\rotas\backup\projeto_mobile_com_rotas.dump"
$hashEsperado = "C11FDDDE2E219781C585873CB3FDB3BD84357AFF8CE84D21BB36F254A2E118FD"
$url = "https://drive.usercontent.google.com/download?id=1r-X_OC5eJqhnf03yeVe2qxIyNMKupXxb&export=download&confirm=t"

$compose = @(
    "-p", "projeto-mobile_alta_performace",
    "-f", "docker-compose.yml"
)

# Verifica Docker
docker info *> $null
if ($LASTEXITCODE -ne 0) {
    throw "Inicie o Docker Desktop e tente novamente."
}

# Cria pasta do backup
New-Item -ItemType Directory -Force (Split-Path $backup) | Out-Null

# Baixa o backup se necessário
$baixar = !(Test-Path $backup)

if (!$baixar) {
    $hashAtual = (Get-FileHash $backup -Algorithm SHA256).Hash
    $baixar = $hashAtual -ne $hashEsperado
}

if ($baixar) {
    $temporario = "$backup.download"
    if (Test-Path $temporario) { Remove-Item $temporario }

    Write-Host "Baixando backup do Google Drive..."
    Invoke-WebRequest -Uri $url -OutFile $temporario -MaximumRedirection 10

    $hashBaixado = (Get-FileHash $temporario -Algorithm SHA256).Hash
    if ($hashBaixado -ne $hashEsperado) {
        Remove-Item $temporario
        throw "Download inválido. Confira o compartilhamento do Google Drive."
    }

    Move-Item $temporario $backup -Force
}

Write-Host "Backup verificado!"

# Configura senha local
if (!(Test-Path ".env")) {
    [System.IO.File]::WriteAllText(".env", "", [System.Text.UTF8Encoding]::new($false))
}

$envAtual = Get-Content ".env" -Raw
if ($envAtual -notmatch '(?m)^\s*POSTGRES_PASSWORD\s*=\s*\S') {
    $senhaSegura = Read-Host "Defina uma senha local para o PostgreSQL" -AsSecureString
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($senhaSegura)

    try {
        $senha = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
        if ([string]::IsNullOrWhiteSpace($senha)) {
            throw "A senha não pode estar vazia."
        }

        $senhaEscapada = $senha.Replace('\', '\\').Replace("'", "\'")
        $linha = "POSTGRES_PASSWORD='$senhaEscapada'"

        if ($envAtual -match '(?m)^\s*POSTGRES_PASSWORD\s*=.*$') {
            $envAtual = [regex]::Replace($envAtual, '(?m)^\s*POSTGRES_PASSWORD\s*=.*$', $linha)
        } else {
            $envAtual = $envAtual.TrimEnd() + "`r`n" + $linha + "`r`n"
        }

        [System.IO.File]::WriteAllText(".env", $envAtual, [System.Text.UTF8Encoding]::new($false))
    }
    finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    }
}

# Valida Compose e inicia banco
docker compose @compose config --quiet
if ($LASTEXITCODE -ne 0) { throw "Configuração do Docker Compose inválida." }

docker compose @compose up -d banco
if ($LASTEXITCODE -ne 0) { throw "Não foi possível iniciar o banco." }


# Aguarda PostgreSQL e restauracao completa
$esperado = "701|119415|92077|119415"
$pronto = $false

$sql = "SELECT (SELECT COUNT(*) FROM public.locais) || '|' || (SELECT COUNT(*) FROM rotas.carro_ways) || '|' || (SELECT COUNT(*) FROM rotas.carro_ways_vertices_pgr) || '|' || (SELECT COUNT(*) FROM rotas.carro_ways_sensoriais);"

Write-Host "Aguardando restauracao completa do banco..."

for ($i = 0; $i -lt 120; $i++) {
    $resultado = docker compose @compose exec -T banco psql -U projeto_dev -d projeto_mobile -tA -c $sql 2>$null

    if ($LASTEXITCODE -eq 0 -and $resultado.Trim() -eq $esperado) {
        $pronto = $true
        break
    }

    Start-Sleep -Seconds 2
}

if (!$pronto) {
    throw "O banco nao terminou a restauracao ou os dados nao correspondem ao esperado."
}

Write-Host ""
Write-Host "Locais: 701"
Write-Host "Vias: 119415"
Write-Host "Vertices: 92077"
Write-Host "Vias sensoriais: 119415"
Write-Host ""
Write-Host "Banco do SensiCare preparado e validado com sucesso!" -ForegroundColor Green
