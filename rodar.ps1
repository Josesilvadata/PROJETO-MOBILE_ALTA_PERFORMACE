# Sobe o banco (Docker) e o back-end Spring Boot com as variaveis de ambiente.
# Uso: na raiz do projeto, rode .\rodar.ps1

$ErrorActionPreference = "Stop"

$raiz = $PSScriptRoot
$backend = Join-Path $raiz "backend_folder\backend"
$envFile = Join-Path $raiz ".env"

$compose = @(
    "-p", "projeto-mobile_alta_performace",
    "-f", "docker-compose.yml"
)

# 1) Carrega o .env
if (-not (Test-Path $envFile)) {
    throw "Arquivo .env nao encontrado. Execute primeiro preparar_banco.ps1."
}

Get-Content $envFile | ForEach-Object {
    if ($_ -match '^\s*([^#=\s]+)\s*=\s*(.*)$') {
        $chave = $matches[1]
        $valor = $matches[2].Trim()

        if (($valor.StartsWith("'") -and $valor.EndsWith("'")) -or
            ($valor.StartsWith('"') -and $valor.EndsWith('"'))) {
            $valor = $valor.Substring(1, $valor.Length - 2)
        }

        Set-Item "env:$chave" $valor
    }
}

if (-not $env:POSTGRES_PASSWORD) {
    throw "POSTGRES_PASSWORD nao esta definido no .env."
}

# 2) Variaveis do back-end
if (-not $env:DB_URL) {
    $env:DB_URL = "jdbc:postgresql://localhost:5433/projeto_mobile"
}

if (-not $env:DB_USER) {
    $env:DB_USER = "projeto_dev"
}

if (-not $env:DB_PASSWORD) {
    $env:DB_PASSWORD = $env:POSTGRES_PASSWORD
}

if (-not $env:JWT_EXPIRATION_MS) {
    $env:JWT_EXPIRATION_MS = "3600000"
}

if (-not $env:JWT_SECRET) {
    $env:JWT_SECRET = "chave-de-teste-local-com-mais-de-32-caracteres-123"
}

# 3) Valida e inicia o banco
Write-Host "Verificando Docker Compose..." -ForegroundColor Cyan

Push-Location $raiz

try {
    docker compose @compose config --quiet

    if ($LASTEXITCODE -ne 0) {
        throw "Configuracao do Docker Compose invalida."
    }

    Write-Host "Subindo o banco..." -ForegroundColor Cyan

    docker compose @compose up -d banco

    if ($LASTEXITCODE -ne 0) {
        throw "Nao foi possivel iniciar o banco."
    }
}
finally {
    Pop-Location
}

# 4) Sobe o back-end
Write-Host "Subindo o back-end..." -ForegroundColor Cyan

Push-Location $backend

try {
    .\mvnw spring-boot:run
}
finally {
    Pop-Location
}