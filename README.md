# Projeto Mobile Alta Performance — SensiCare

Aplicação mobile com **front-end em React**, **back-end em Spring Boot** e banco de dados **PostgreSQL com PostGIS e pgRouting**.

O projeto organiza locais com seus níveis sensoriais (ruído, iluminação e movimento de pessoas), permite que usuários definam suas sensibilidades e salvem locais favoritos. Também possui uma base de dados geográfica de vias para dar suporte ao planejamento de rotas.

> Status: em desenvolvimento. O banco de dados possui os locais, os dados sensoriais demonstrativos e a estrutura de roteamento.

---

## Sumário

- [Tecnologias](#tecnologias)
- [Estrutura do repositório](#estrutura-do-repositório)
- [Banco de dados](#banco-de-dados)
- [Como preparar o ambiente](#como-preparar-o-ambiente)
- [Como rodar o back-end](#como-rodar-o-back-end)
- [Como rodar o front-end](#como-rodar-o-front-end)
- [Endpoints da API](#endpoints-da-api)
- [Estrutura do back-end](#estrutura-do-back-end)
- [Segurança](#segurança)
- [Próximos passos](#próximos-passos)
- [Equipe](#equipe)

---

## Tecnologias

| Camada            | Tecnologia                                                   |
| ----------------- | ------------------------------------------------------------ |
| Front-end         | React                                                        |
| Back-end          | Java 17+, Spring Boot 4.1.1, Spring Web MVC, Spring Data JPA |
| Segurança         | Spring Security e BCrypt                                     |
| Banco de dados    | PostgreSQL 17                                                |
| Dados geográficos | PostGIS 3.5                                                  |
| Cálculo de rotas  | pgRouting 3.8                                                |
| Containerização   | Docker e Docker Compose                                      |
| Build             | Maven Wrapper                                                |

---

## Estrutura do repositório

```text
PROJETO-MOBILE_ALTA_PERFORMACE/
├── backend_folder/
│   └── backend/              # API em Spring Boot
├── frontend/                 # Aplicação React
├── database/
│   └── rotas/
│       ├── backup/           # Backup do banco (não versionado)
│       ├── 99_restaurar_backup.sh
│       └── ...               # Arquivos e configurações de roteamento
├── docker-compose.yml
├── docker-compose.teste.yml
├── preparar_banco.ps1        # Preparação e validação automática do banco
├── rodar.ps1                 # Inicialização do back-end e banco
└── README.md
```

---

## Banco de dados

O projeto utiliza PostgreSQL 17 com as extensões PostGIS e pgRouting.

O banco possui as seguintes tabelas principais:

| Tabela                    | Descrição                                      |
| ------------------------- | ---------------------------------------------- |
| `usuarios`                | Contas dos usuários                            |
| `dimensoes_sensoriais`    | Dimensões: ruído, iluminação e movimento       |
| `usuario_sensibilidades`  | Sensibilidades definidas pelos usuários        |
| `locais`                  | Locais cadastrados com coordenadas geográficas |
| `local_niveis_sensoriais` | Níveis sensoriais associados aos locais        |
| `favoritos`               | Locais salvos pelos usuários                   |

### Dados geográficos e roteamento

Além das tabelas principais, o banco possui o schema `rotas`, utilizado para armazenar os dados necessários ao cálculo de caminhos.

Entre as estruturas utilizadas estão:

- `carro_ways`: vias importadas do OpenStreetMap.
- `carro_ways_vertices_pgr`: vértices da rede viária.
- `carro_ways_sensoriais`: atributos sensoriais associados às vias.
- `usuario_preferencias_rota`: preferências de roteamento.
- `usuario_pesos_sensoriais`: pesos utilizados nos cálculos sensoriais.

A base atual contém:

| Informação                    | Quantidade |
| ----------------------------- | ---------: |
| Locais                        |        701 |
| Vias                          |    119.415 |
| Vértices                      |     92.077 |
| Vias com atributos sensoriais |    119.415 |

**Observação:** os níveis sensoriais demonstrativos são fictícios e servem para desenvolvimento e demonstração. Não representam medições reais das vias ou dos locais.

---

## Como preparar o ambiente

### Pré-requisitos

Antes de começar, instale:

- Git.
- Docker Desktop.
- Windows com PowerShell.

O Docker Desktop precisa estar aberto e em execução.

### 1. Clonar o repositório

```powershell
git clone URL_DO_REPOSITORIO
```

Entre na pasta do projeto:

```powershell
cd PROJETO-MOBILE_ALTA_PERFORMACE
```

### 2. Preparar o banco automaticamente

Na pasta raiz do projeto, execute:

```powershell
.\preparar_banco.ps1
```

O script realiza automaticamente:

1. Verifica se o Docker está funcionando.
2. Cria a pasta necessária para armazenar o backup.
3. Baixa o backup do banco caso ele não esteja disponível ou não corresponda ao arquivo esperado.
4. Verifica a integridade do backup utilizando SHA-256.
5. Cria o arquivo `.env`, caso necessário, e solicita uma senha local para o PostgreSQL.
6. Valida a configuração do Docker Compose.
7. Inicia o container do banco de dados.
8. Aguarda a restauração e verifica os dados.

Ao final, o script confirma os seguintes totais:

```text
Locais: 701
Vias: 119415
Vertices: 92077
Vias sensoriais: 119415

Banco do SensiCare preparado e validado com sucesso!
```

Se o PowerShell bloquear a execução, utilize:

```powershell
powershell -ExecutionPolicy Bypass -File .\preparar_banco.ps1
```

**Importante:** o backup completo não é armazenado diretamente no GitHub. O script realiza o download e verifica sua integridade automaticamente.

### 3. Inicialização e restauração do banco

O Docker Compose utiliza um volume persistente chamado `dados_postgres`.

O script `99_restaurar_backup.sh` é executado automaticamente pelo PostgreSQL durante a primeira inicialização de um volume vazio, restaurando o backup completo.

A restauração inclui:

- Estruturas e dados das tabelas principais.
- Locais e avaliações sensoriais.
- Extensões e estruturas geográficas.
- Rede viária importada do OpenStreetMap.
- Vértices e atributos sensoriais das vias.
- Estruturas de apoio ao roteamento.

**Importante:** os scripts de inicialização do PostgreSQL são executados somente quando o diretório de dados está vazio. Em um volume já existente, o Docker não realiza uma nova restauração automaticamente.

O `preparar_banco.ps1` verifica os dados existentes e não apaga o volume.

### 4. Verificar o banco

Para verificar o estado do container:

```powershell
docker compose -p projeto-mobile_alta_performace -f docker-compose.yml ps
```

Para verificar a quantidade de locais:

```powershell
docker compose -p projeto-mobile_alta_performace -f docker-compose.yml exec banco psql -U projeto_dev -d projeto_mobile -c "SELECT COUNT(*) FROM locais;"
```

Para verificar a quantidade de vias:

```powershell
docker compose -p projeto-mobile_alta_performace -f docker-compose.yml exec banco psql -U projeto_dev -d projeto_mobile -c "SELECT COUNT(*) FROM rotas.carro_ways;"
```

Para verificar a quantidade de vértices:

```powershell
docker compose -p projeto-mobile_alta_performace -f docker-compose.yml exec banco psql -U projeto_dev -d projeto_mobile -c "SELECT COUNT(*) FROM rotas.carro_ways_vertices_pgr;"
```

### 5. Parar o banco

```powershell
docker compose -p projeto-mobile_alta_performace -f docker-compose.yml stop
```

Os dados ficam armazenados no volume Docker `dados_postgres` e permanecem salvos após a parada ou reinicialização do container.

**Atenção:** não utilize `docker compose down -v` para parar o projeto, pois esse comando pode remover o volume e apagar os dados persistidos.

---

## Como rodar o back-end

### Pré-requisitos

- Java 17 ou superior.
- Banco preparado e em execução.
- IDE de sua preferência, como VS Code ou IntelliJ.

### 1. Iniciar o banco e o back-end

Na pasta raiz do projeto, execute:

```powershell
.\rodar.ps1
```

Esse script inicia o banco pelo Docker Compose e executa o back-end Spring Boot.

Se o PowerShell bloquear a execução:

```powershell
powershell -ExecutionPolicy Bypass -File .\rodar.ps1
```

### 2. Configuração manual do back-end

Caso prefira iniciar o back-end manualmente, configure as variáveis de ambiente no PowerShell:

```powershell
$env:DB_URL = "jdbc:postgresql://localhost:5433/projeto_mobile"
$env:DB_USER = "projeto_dev"
$env:DB_PASSWORD = "SUA_SENHA_LOCAL"
```

A senha deve ser a mesma configurada no arquivo `.env`. Não publique suas credenciais no GitHub.

Em seguida:

```powershell
cd backend_folder\backend
.\mvnw spring-boot:run
```

O back-end utiliza Java 17 ou superior e Maven Wrapper, que já está incluído no projeto.

A API ficará disponível em:

```text
http://localhost:8080
```

---

## Como rodar o front-end

O front-end deve ser iniciado em outro terminal.

Na pasta raiz do projeto:

```powershell
cd frontend
npm install
npm run dev
```

O Vite normalmente disponibiliza a aplicação em:

```text
http://localhost:5173
```

---

## Endpoints da API

Base URL:

```text
http://localhost:8080/api
```

### `POST /api/cadastro`

Cria um novo usuário.

**Corpo da requisição:**

```json
{
  "nome": "Maria",
  "email": "maria@email.com",
  "senha": "123456"
}
```

**Respostas:**

| Código | Significado                           |
| ------ | ------------------------------------- |
| `201`  | Usuário cadastrado com sucesso        |
| `400`  | Nome, e-mail ou senha não preenchidos |
| `409`  | E-mail já cadastrado                  |

### `POST /api/login`

Autentica um usuário.

**Corpo da requisição:**

```json
{
  "email": "maria@email.com",
  "senha": "123456"
}
```

**Resposta de sucesso (`200`):**

```json
{
  "mensagem": "Login realizado com sucesso",
  "id": 1,
  "nome": "Maria"
}
```

**Respostas de erro:**

| Código | Significado               |
| ------ | ------------------------- |
| `401`  | E-mail ou senha inválidos |

### Testando pelo PowerShell

```powershell
Invoke-RestMethod -Uri "http://localhost:8080/api/cadastro" -Method Post -ContentType "application/json" -Body '{"nome":"Maria","email":"maria@email.com","senha":"123456"}'

Invoke-RestMethod -Uri "http://localhost:8080/api/login" -Method Post -ContentType "application/json" -Body '{"email":"maria@email.com","senha":"123456"}'
```

> Observação: o PowerShell do Windows pode enviar caracteres acentuados em outra codificação e causar erro `400`. Para testes, utilize nomes sem acento ou o Postman. O front-end em React envia os dados em UTF-8.

---

## Estrutura do back-end

```text
backend_folder/backend/src/main/java/com/projeto/backend/
├── BackendApplication.java
├── config/
│   └── SecurityConfig.java
├── controller/
│   └── ClienteController.java
├── dto/
│   └── AuthRequest.java
├── model/
│   └── Cliente.java
└── repository/
    └── ClienteRepository.java
```

---

## Segurança

- As senhas são armazenadas como hash **BCrypt** na coluna `senha_hash`.
- As credenciais do banco ficam em variáveis de ambiente ou em arquivo local ignorado pelo Git.
- O `ddl-auto=none` impede que o Spring altere automaticamente as tabelas do banco.
- Atualmente, a API não emite token de sessão (JWT). O login valida as credenciais e retorna os dados do usuário.

---

## Próximos passos

- [ ] Integrar as telas de cadastro e login do React aos endpoints.
- [ ] Implementar autenticação com token (JWT).
- [ ] Desenvolver endpoints de locais e níveis sensoriais.
- [ ] Desenvolver endpoints de sensibilidades do usuário e favoritos.
- [ ] Integrar o cálculo de rotas à aplicação.
- [ ] Aprimorar os critérios de avaliação sensorial das rotas.
- [ ] Implementar testes automatizados.

---

## Equipe

| Integrante | Responsabilidade |
| ---------- | ---------------- |
| Luiza      | Banco de dados   |
| Jorge      | Banco de dados   |
| José       | Back-end         |
| Cauã       | Back-end         |
| Igor       | Front-end        |
| Guilherme  | Front-end        |

---
