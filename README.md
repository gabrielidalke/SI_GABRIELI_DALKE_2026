# SI_GABRIELI_DALKE_2026

Sistema de gestão para salão de beleza, desenvolvido para a disciplina de Sistemas de Informação.

## Tecnologias utilizadas

### Backend
- Java 17
- Spring Boot 4
- Spring Data JPA / Hibernate
- PostgreSQL
- Lombok
- Maven

### Frontend
- React 19
- TypeScript
- Vite
- React Router DOM
- Axios

## Estrutura do projeto

```
SI_GABRIELI_DALKE_2026/
├── salao-backend/          API REST (Spring Boot)
│   ├── schema.sql          criação do banco de dados e das tabelas
│   └── dados_iniciais.sql  países, estados, cidades e cadastros básicos
└── salao-frontend/         interface web (React + Vite)
```

## Como executar

### Pré-requisitos
- Java 17
- PostgreSQL 16 ou superior
- Node.js 22 ou superior

### 1. Banco de dados

O banco é criado manualmente a partir dos scripts SQL. Na pasta `salao-backend`:

```
psql -U postgres -f schema.sql
psql -U postgres -d salao_db -f dados_iniciais.sql
```

O `schema.sql` cria o banco `salao_db` e todas as tabelas. O `dados_iniciais.sql` cadastra o Brasil, os 27 estados, os 5.570 municípios do IBGE, as classificações de conta, as formas de pagamento e as unidades de medida. Os scripts também podem ser executados pelo pgAdmin ou pelo DBeaver.

### 2. Backend

Na pasta `salao-backend`, copie `src/main/resources/application.properties.example` para `src/main/resources/application.properties` e informe a senha do PostgreSQL. Depois:

```
mvnw.cmd spring-boot:run
```

No Linux ou macOS, use `./mvnw spring-boot:run`. A API fica disponível em http://localhost:8080.

### 3. Frontend

Na pasta `salao-frontend`:

```
npm install
npm run dev
```

O sistema abre em http://localhost:5173.

## Testes

Os testes de integração rodam em um banco separado, `salao_scratch`, criado com o mesmo `schema.sql` (troque `salao_db` por `salao_scratch` no início do script):

```
mvnw.cmd test -Dsalao.integracao=true
```
