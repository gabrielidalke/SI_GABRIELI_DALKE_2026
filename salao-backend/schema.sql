-- Script de criação do banco de dados do sistema Salão (SI_GABRIELI_DALKE_2026).
-- Banco criado manualmente, conforme solicitado na disciplina de Sistemas de Informação.
-- Depois de criar as tabelas, execute dados_iniciais.sql.

CREATE DATABASE salao_db;

\c salao_db

SET client_encoding = 'UTF8';

-- ============================================================
-- Localização
-- ============================================================

CREATE TABLE paises (
    id            BIGSERIAL     PRIMARY KEY,
    nome          VARCHAR(100)  NOT NULL,
    sigla         VARCHAR(5),
    nacionalidade VARCHAR(100),
    moeda         VARCHAR(50),
    ddi           VARCHAR(6),
    ativo         BOOLEAN       NOT NULL DEFAULT TRUE,
    criado_em     TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMP
);

CREATE TABLE estados (
    id            BIGSERIAL     PRIMARY KEY,
    nome          VARCHAR(100)  NOT NULL,
    uf            VARCHAR(2)    NOT NULL UNIQUE,
    ativo         BOOLEAN       NOT NULL DEFAULT TRUE,
    criado_em     TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMP,
    pais_id       BIGINT        NOT NULL REFERENCES paises(id)
);

CREATE TABLE cidades (
    id            BIGSERIAL     PRIMARY KEY,
    nome          VARCHAR(100)  NOT NULL,
    codigo_ibge   VARCHAR(10),
    ddd           VARCHAR(3),
    ativo         BOOLEAN       NOT NULL DEFAULT TRUE,
    criado_em     TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMP,
    estado_id     BIGINT        NOT NULL REFERENCES estados(id),
    CONSTRAINT uk_cidade_nome_estado UNIQUE (nome, estado_id)
);

-- ============================================================
-- Cadastros gerais
-- ============================================================

CREATE TABLE categorias (
    id            BIGSERIAL     PRIMARY KEY,
    nome          VARCHAR(60)   NOT NULL UNIQUE,
    ativo         BOOLEAN       NOT NULL DEFAULT TRUE,
    criado_em     TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMP
);

CREATE TABLE servicos (
    id            BIGSERIAL     PRIMARY KEY,
    nome          VARCHAR(60)   NOT NULL UNIQUE,
    descricao     VARCHAR(255),
    duracao_min   INT           NOT NULL,
    preco         DECIMAL(10,2) NOT NULL,
    ativo         BOOLEAN       NOT NULL DEFAULT TRUE,
    criado_em     TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMP
);

CREATE TABLE marcas (
    id            BIGSERIAL     PRIMARY KEY,
    marca         VARCHAR(100)  NOT NULL,
    ativo         BOOLEAN       NOT NULL DEFAULT TRUE,
    criado_em     TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMP
);

CREATE TABLE unidades_medida (
    id             BIGSERIAL     PRIMARY KEY,
    unidade_medida VARCHAR(100)  NOT NULL,
    sigla          VARCHAR(10)   NOT NULL,
    ativo          BOOLEAN       NOT NULL DEFAULT TRUE,
    criado_em      TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em  TIMESTAMP
);

CREATE TABLE ncm_sh (
    id            BIGSERIAL     PRIMARY KEY,
    codigo        VARCHAR(20)   NOT NULL UNIQUE,
    descricao     VARCHAR(200),
    aliquota_icms DECIMAL(5,2)  NOT NULL DEFAULT 0 CHECK (aliquota_icms BETWEEN 0 AND 100),
    aliquota_ipi  DECIMAL(5,2)  NOT NULL DEFAULT 0 CHECK (aliquota_ipi BETWEEN 0 AND 100),
    ativo         BOOLEAN       NOT NULL DEFAULT TRUE,
    criado_em     TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMP
);

CREATE TABLE classificacoes_conta (
    id            BIGSERIAL     PRIMARY KEY,
    nome          VARCHAR(60)   NOT NULL UNIQUE,
    ativo         BOOLEAN       NOT NULL DEFAULT TRUE,
    criado_em     TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMP
);

-- ============================================================
-- Pessoas
-- ============================================================

CREATE TABLE clientes (
    id              BIGSERIAL    PRIMARY KEY,
    nome            VARCHAR(50)  NOT NULL,
    apelido         VARCHAR(60),
    email           VARCHAR(100),
    telefone        VARCHAR(20),
    endereco        VARCHAR(200),
    numero          VARCHAR(5),
    complemento     VARCHAR(100),
    bairro          VARCHAR(50),
    cep             VARCHAR(9),
    tipo_pessoa     VARCHAR(8)   NOT NULL DEFAULT 'FISICA' CHECK (tipo_pessoa IN ('FISICA', 'JURIDICA')),
    cpf_cnpj        VARCHAR(18)  UNIQUE,
    rg              VARCHAR(14),
    inscricao_estadual VARCHAR(20),
    data_nascimento DATE,
    sexo            VARCHAR(1),
    estado_civil    VARCHAR(20),
    observacao      VARCHAR(255),
    limite_credito  DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (limite_credito >= 0),
    ativo           BOOLEAN      NOT NULL DEFAULT TRUE,
    criado_em       TIMESTAMP    NOT NULL DEFAULT NOW(),
    atualizado_em   TIMESTAMP,
    cidade_id       BIGINT REFERENCES cidades(id),
    condicao_pagamento_id BIGINT
);

CREATE TABLE funcoes (
    id            BIGSERIAL     PRIMARY KEY,
    funcao        VARCHAR(60)   NOT NULL UNIQUE,
    salario_base  DECIMAL(10,2) NOT NULL DEFAULT 0 CHECK (salario_base >= 0),
    ativo         BOOLEAN       NOT NULL DEFAULT TRUE,
    criado_em     TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMP
);

CREATE TABLE funcionarios (
    id                  BIGSERIAL    PRIMARY KEY,
    nome                VARCHAR(100) NOT NULL,
    apelido             VARCHAR(60),
    email               VARCHAR(100) NOT NULL,
    telefone            VARCHAR(20)  NOT NULL,
    tipo_pessoa         VARCHAR(8)   NOT NULL DEFAULT 'FISICA' CHECK (tipo_pessoa IN ('FISICA', 'JURIDICA')),
    cpf_cnpj            VARCHAR(18)  UNIQUE,
    rg                  VARCHAR(20),
    inscricao_estadual  VARCHAR(20),
    data_nascimento     DATE,
    data_admissao       DATE         NOT NULL,
    data_demissao       DATE,
    sexo                VARCHAR(1),
    estado_civil        VARCHAR(20),
    endereco            VARCHAR(200),
    numero              VARCHAR(5),
    complemento         VARCHAR(100),
    bairro              VARCHAR(50),
    cep                 VARCHAR(9),
    salario             DECIMAL(10,2),
    percentual_comissao DECIMAL(5,2) NOT NULL DEFAULT 0,
    observacao          VARCHAR(255),
    ativo               BOOLEAN      NOT NULL DEFAULT TRUE,
    criado_em           TIMESTAMP    NOT NULL DEFAULT NOW(),
    atualizado_em       TIMESTAMP,
    cidade_id           BIGINT REFERENCES cidades(id),
    funcao_id           BIGINT REFERENCES funcoes(id)
);

-- ============================================================
-- Financeiro / pagamento
-- ============================================================

CREATE TABLE formas_pagamento (
    id             BIGSERIAL     PRIMARY KEY,
    forma_pagamento VARCHAR(100) NOT NULL,
    percentual     DECIMAL(5,2)  NOT NULL DEFAULT 0,
    numero_dias    INT           NOT NULL DEFAULT 0,
    ativo          BOOLEAN       NOT NULL DEFAULT TRUE,
    criado_em      TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em  TIMESTAMP
);

CREATE TABLE condicoes_pagamento (
    id            BIGSERIAL    PRIMARY KEY,
    condicao      VARCHAR(100) NOT NULL,
    multa         DECIMAL(5,2) NOT NULL DEFAULT 0,
    juro          DECIMAL(5,2) NOT NULL DEFAULT 0,
    desconto      DECIMAL(5,2) NOT NULL DEFAULT 0,
    ativo         BOOLEAN      NOT NULL DEFAULT TRUE,
    criado_em     TIMESTAMP    NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMP
);

ALTER TABLE clientes ADD CONSTRAINT fk_cliente_condicao_pagamento
    FOREIGN KEY (condicao_pagamento_id) REFERENCES condicoes_pagamento(id);

CREATE TABLE parcelas (
    id                    BIGSERIAL    PRIMARY KEY,
    numero_parcela        INT,
    dias_vencimento       INT          NOT NULL,
    percentual            DECIMAL(5,2) NOT NULL DEFAULT 0,
    ativo                 BOOLEAN      NOT NULL DEFAULT TRUE,
    criado_em             TIMESTAMP    NOT NULL DEFAULT NOW(),
    atualizado_em         TIMESTAMP,
    forma_pagamento_id    BIGINT REFERENCES formas_pagamento(id),
    condicao_pagamento_id BIGINT REFERENCES condicoes_pagamento(id)
);

-- ============================================================
-- Fornecedores e produtos
-- ============================================================

CREATE TABLE fornecedores (
    id                    BIGSERIAL    PRIMARY KEY,
    tipo_pessoa           VARCHAR(8)   NOT NULL DEFAULT 'JURIDICA' CHECK (tipo_pessoa IN ('FISICA', 'JURIDICA')),
    fornecedor            VARCHAR(150) NOT NULL,
    nome_fantasia         VARCHAR(150),
    cpf_cnpj              VARCHAR(18)  UNIQUE,
    rg                    VARCHAR(20),
    inscricao_estadual    VARCHAR(20),
    insc_est_subst_trib   VARCHAR(20),
    inscricao_municipal   VARCHAR(20),
    endereco              VARCHAR(200),
    numero                VARCHAR(10),
    complemento           VARCHAR(100),
    bairro                VARCHAR(100),
    cep                   VARCHAR(9),
    fone                  VARCHAR(15),
    celular               VARCHAR(15),
    email                 VARCHAR(150),
    contato               VARCHAR(100),
    site                  VARCHAR(150),
    observacao            VARCHAR(500),
    ativo                 BOOLEAN      NOT NULL DEFAULT TRUE,
    criado_em             TIMESTAMP    NOT NULL DEFAULT NOW(),
    atualizado_em         TIMESTAMP,
    cidade_id             BIGINT REFERENCES cidades(id),
    condicao_pagamento_id BIGINT REFERENCES condicoes_pagamento(id)
);

CREATE TABLE produtos (
    id                 BIGSERIAL     PRIMARY KEY,
    nome               VARCHAR(100)  NOT NULL UNIQUE,
    descricao          VARCHAR(255),
    preco_venda        DECIMAL(10,2) NOT NULL,
    preco_custo        DECIMAL(10,2),
    custo_medio        DECIMAL(12,4) NOT NULL DEFAULT 0 CHECK (custo_medio >= 0),
    desconto           DECIMAL(5,2)  NOT NULL DEFAULT 0,
    quantidade         INT           NOT NULL DEFAULT 0,
    quantidade_minima  INT           NOT NULL DEFAULT 0 CHECK (quantidade_minima >= 0),
    peso_bruto         DECIMAL(10,3) NOT NULL DEFAULT 0 CHECK (peso_bruto >= 0),
    peso_liquido       DECIMAL(10,3) NOT NULL DEFAULT 0 CHECK (peso_liquido >= 0),
    ativo              BOOLEAN       NOT NULL DEFAULT TRUE,
    criado_em          TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em      TIMESTAMP,
    marca_id           BIGINT REFERENCES marcas(id),
    unidade_medida_id  BIGINT REFERENCES unidades_medida(id),
    categoria_id       BIGINT REFERENCES categorias(id),
    ncm_sh_id          BIGINT REFERENCES ncm_sh(id),
    CONSTRAINT ck_produto_pesos CHECK (peso_liquido <= peso_bruto)
);

-- ============================================================
-- Agendamentos
-- ============================================================

CREATE TABLE agendamentos (
    id             BIGSERIAL     PRIMARY KEY,
    data_hora      TIMESTAMP     NOT NULL,
    observacao     VARCHAR(500),
    status         VARCHAR(20)   NOT NULL DEFAULT 'AGENDADO',
    valor_total    DECIMAL(10,2),
    criado_em      TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em  TIMESTAMP,
    cliente_id     BIGINT REFERENCES clientes(id),
    funcionario_id BIGINT REFERENCES funcionarios(id)
);

CREATE TABLE agendamento_servicos (
    agendamento_id BIGINT NOT NULL REFERENCES agendamentos(id) ON DELETE CASCADE,
    servico_id     BIGINT NOT NULL REFERENCES servicos(id),
    PRIMARY KEY (agendamento_id, servico_id)
);

CREATE TABLE transportadoras (
    id            BIGSERIAL    PRIMARY KEY,
    tipo_pessoa   VARCHAR(8)   NOT NULL DEFAULT 'JURIDICA' CHECK (tipo_pessoa IN ('FISICA', 'JURIDICA')),
    nome          VARCHAR(150) NOT NULL,
    nome_fantasia VARCHAR(150),
    cpf_cnpj      VARCHAR(18) UNIQUE,
    rg            VARCHAR(20),
    inscricao_estadual  VARCHAR(20),
    insc_est_subst_trib VARCHAR(20),
    fone          VARCHAR(15),
    email         VARCHAR(150),
    site          VARCHAR(150),
    endereco      VARCHAR(200),
    numero        VARCHAR(10),
    complemento   VARCHAR(100),
    bairro        VARCHAR(100),
    cep           VARCHAR(9),
    ativo         BOOLEAN      NOT NULL DEFAULT TRUE,
    criado_em     TIMESTAMP    NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMP,
    cidade_id     BIGINT REFERENCES cidades(id)
);

-- ============================================================
-- Pedido de Compra e Nota de Entrada
-- ============================================================

CREATE TABLE pedidos_compra (
    numero        INTEGER      NOT NULL CHECK (numero > 0),
    serie         INTEGER      NOT NULL CHECK (serie > 0),
    modelo        INTEGER      NOT NULL CHECK (modelo > 0),
    fornecedor_id BIGINT       NOT NULL REFERENCES fornecedores(id),
    data_pedido   DATE         NOT NULL,
    observacoes   VARCHAR(500),
    condicao_pagamento_id BIGINT REFERENCES condicoes_pagamento(id),
    valor_frete     DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (valor_frete >= 0),
    valor_seguro    DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (valor_seguro >= 0),
    outras_despesas DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (outras_despesas >= 0),
    situacao      VARCHAR(10)  NOT NULL DEFAULT 'ABERTA' CHECK (situacao IN ('ABERTA', 'PARCIAL', 'CONCLUIDA')),
    criado_em     TIMESTAMP    NOT NULL DEFAULT NOW(),
    atualizado_em TIMESTAMP,
    PRIMARY KEY (numero, serie, modelo, fornecedor_id)
);

CREATE TABLE pedidos_compra_itens (
    numero              INTEGER       NOT NULL,
    serie               INTEGER       NOT NULL,
    modelo              INTEGER       NOT NULL,
    fornecedor_id       BIGINT        NOT NULL,
    produto_id          BIGINT        NOT NULL REFERENCES produtos(id),
    classificacao_conta_id BIGINT     REFERENCES classificacoes_conta(id),
    quantidade          DECIMAL(10,3) NOT NULL CHECK (quantidade > 0),
    valor_unitario      DECIMAL(10,2) NOT NULL CHECK (valor_unitario >= 0),
    desconto_percentual DECIMAL(5,2)  NOT NULL DEFAULT 0 CHECK (desconto_percentual BETWEEN 0 AND 100),
    desconto_valor      DECIMAL(12,2) NOT NULL DEFAULT 0,
    quantidade_recebida DECIMAL(10,3) NOT NULL DEFAULT 0 CHECK (quantidade_recebida >= 0),
    PRIMARY KEY (numero, serie, modelo, fornecedor_id, produto_id),
    FOREIGN KEY (numero, serie, modelo, fornecedor_id)
        REFERENCES pedidos_compra (numero, serie, modelo, fornecedor_id) ON DELETE CASCADE
);

CREATE TABLE notas_entrada (
    numero                INTEGER       NOT NULL CHECK (numero > 0),
    serie                 INTEGER       NOT NULL CHECK (serie > 0),
    modelo                INTEGER       NOT NULL CHECK (modelo > 0),
    fornecedor_id         BIGINT        NOT NULL REFERENCES fornecedores(id),
    data_emissao          DATE          NOT NULL,
    data_chegada          DATE,
    tipo_frete            VARCHAR(3)    CHECK (tipo_frete IN ('CIF', 'FOB', 'OUT')),
    valor_produtos        DECIMAL(12,2) NOT NULL DEFAULT 0,
    valor_frete           DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (valor_frete >= 0),
    valor_seguro          DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (valor_seguro >= 0),
    outras_despesas       DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (outras_despesas >= 0),
    valor_desconto        DECIMAL(12,2) NOT NULL DEFAULT 0,
    valor_total           DECIMAL(12,2) NOT NULL DEFAULT 0,
    condicao_pagamento_id BIGINT        REFERENCES condicoes_pagamento(id),
    forma_pagamento_id    BIGINT        REFERENCES formas_pagamento(id),
    transportadora_id     BIGINT        REFERENCES transportadoras(id),
    placa_veiculo         VARCHAR(10),
    observacoes           VARCHAR(500),
    situacao              VARCHAR(10)   NOT NULL DEFAULT 'PENDENTE' CHECK (situacao IN ('PENDENTE', 'CONFERIDA', 'CANCELADA')),
    motivo_cancelamento   VARCHAR(300),
    cancelado_em          TIMESTAMP,
    pedido_numero         INTEGER,
    pedido_serie          INTEGER,
    pedido_modelo         INTEGER,
    criado_em             TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em         TIMESTAMP,
    PRIMARY KEY (numero, serie, modelo, fornecedor_id),
    CONSTRAINT ck_nota_entrada_chegada CHECK (data_chegada IS NULL OR data_chegada >= data_emissao),
    CONSTRAINT ck_nota_entrada_cancelamento CHECK (
        (situacao = 'CANCELADA' AND motivo_cancelamento IS NOT NULL AND length(trim(motivo_cancelamento)) > 0)
        OR (situacao <> 'CANCELADA' AND motivo_cancelamento IS NULL)),
    CONSTRAINT ck_nota_entrada_pedido CHECK (
        (pedido_numero IS NULL AND pedido_serie IS NULL AND pedido_modelo IS NULL)
        OR (pedido_numero IS NOT NULL AND pedido_serie IS NOT NULL AND pedido_modelo IS NOT NULL)),
    CONSTRAINT fk_nota_entrada_pedido FOREIGN KEY (pedido_numero, pedido_serie, pedido_modelo, fornecedor_id)
        REFERENCES pedidos_compra (numero, serie, modelo, fornecedor_id)
);

CREATE TABLE notas_entrada_itens (
    numero                 INTEGER       NOT NULL,
    serie                  INTEGER       NOT NULL,
    modelo                 INTEGER       NOT NULL,
    fornecedor_id          BIGINT        NOT NULL,
    produto_id             BIGINT        NOT NULL REFERENCES produtos(id),
    classificacao_conta_id BIGINT        NOT NULL REFERENCES classificacoes_conta(id),
    quantidade             DECIMAL(10,3) NOT NULL CHECK (quantidade > 0),
    valor_unitario         DECIMAL(12,2) NOT NULL CHECK (valor_unitario >= 0),
    valor_total            DECIMAL(12,2) NOT NULL,
    desconto_percentual    DECIMAL(5,2)  NOT NULL DEFAULT 0 CHECK (desconto_percentual BETWEEN 0 AND 100),
    desconto_valor         DECIMAL(12,2) NOT NULL DEFAULT 0,
    rateio_frete           DECIMAL(12,2) NOT NULL DEFAULT 0,
    rateio_seguro          DECIMAL(12,2) NOT NULL DEFAULT 0,
    rateio_outras          DECIMAL(12,2) NOT NULL DEFAULT 0,
    custo_final            DECIMAL(12,4) NOT NULL DEFAULT 0,
    PRIMARY KEY (numero, serie, modelo, fornecedor_id, produto_id),
    FOREIGN KEY (numero, serie, modelo, fornecedor_id)
        REFERENCES notas_entrada (numero, serie, modelo, fornecedor_id) ON DELETE CASCADE
);

-- ============================================================
-- Vendas
-- ============================================================

CREATE TABLE vendas (
    id                    BIGSERIAL     PRIMARY KEY,
    numero_venda          VARCHAR(20)   UNIQUE,
    data_venda            DATE          NOT NULL,
    valor_total           DECIMAL(10,2) NOT NULL DEFAULT 0,
    observacao            VARCHAR(500),
    status                VARCHAR(20)   NOT NULL DEFAULT 'RASCUNHO',
    criado_em             TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em         TIMESTAMP,
    cliente_id            BIGINT REFERENCES clientes(id),
    condicao_pagamento_id BIGINT REFERENCES condicoes_pagamento(id)
);

CREATE TABLE venda_itens (
    id             BIGSERIAL     PRIMARY KEY,
    quantidade     DECIMAL(10,3) NOT NULL,
    preco_unitario DECIMAL(10,2) NOT NULL,
    subtotal       DECIMAL(10,2) NOT NULL,
    venda_id       BIGINT        NOT NULL REFERENCES vendas(id) ON DELETE CASCADE,
    produto_id     BIGINT REFERENCES produtos(id)
);

CREATE TABLE notas_fiscais_saida (
    id                  BIGSERIAL     PRIMARY KEY,
    numero_nota         VARCHAR(20),
    serie               VARCHAR(5),
    data_emissao        TIMESTAMP     NOT NULL DEFAULT NOW(),
    chave_acesso        VARCHAR(50),
    valor_total         DECIMAL(10,2),
    transportadora_nome VARCHAR(150),
    veiculo_placa       VARCHAR(10),
    observacao          VARCHAR(500),
    venda_id            BIGINT UNIQUE REFERENCES vendas(id),
    cliente_id          BIGINT REFERENCES clientes(id)
);

CREATE TABLE notas_fiscais_servico (
    id             BIGSERIAL     PRIMARY KEY,
    numero_nota    VARCHAR(20),
    serie          VARCHAR(5),
    data_emissao   TIMESTAMP     NOT NULL DEFAULT NOW(),
    valor_total    DECIMAL(10,2),
    observacao     VARCHAR(500),
    agendamento_id BIGINT UNIQUE REFERENCES agendamentos(id),
    cliente_id     BIGINT REFERENCES clientes(id)
);

-- ============================================================
-- Financeiro — contas
-- ============================================================

-- ============================================================
-- Nota de Saída e Nota de Serviço
-- ============================================================
CREATE TABLE notas_saida (
    modelo                VARCHAR(3)    NOT NULL CHECK (modelo ~ '^[0-9]{1,3}$'),
    serie                 VARCHAR(3)    NOT NULL CHECK (serie ~ '^[0-9]{1,3}$'),
    numero                VARCHAR(9)    NOT NULL CHECK (numero ~ '^[0-9]{1,9}$'),
    cliente_id            BIGINT        NOT NULL REFERENCES clientes(id),
    data_emissao          DATE          NOT NULL,
    data_saida            DATE,
    tipo_frete            VARCHAR(3)    CHECK (tipo_frete IN ('CIF', 'FOB', 'OUT')),
    valor_itens           DECIMAL(12,2) NOT NULL DEFAULT 0,
    valor_frete           DECIMAL(12,2) NOT NULL DEFAULT 0,
    valor_seguro          DECIMAL(12,2) NOT NULL DEFAULT 0,
    outras_despesas       DECIMAL(12,2) NOT NULL DEFAULT 0,
    valor_desconto        DECIMAL(12,2) NOT NULL DEFAULT 0,
    valor_total           DECIMAL(12,2) NOT NULL DEFAULT 0,
    condicao_pagamento_id BIGINT        REFERENCES condicoes_pagamento(id),
    transportadora_id     BIGINT        REFERENCES transportadoras(id),
    observacoes           VARCHAR(500),
    situacao              VARCHAR(20)   NOT NULL DEFAULT 'PENDENTE' CHECK (situacao IN ('PENDENTE', 'CONFERIDA', 'CANCELADA')),
    motivo_cancelamento   VARCHAR(300),
    cancelado_em          TIMESTAMP,
    criado_em             TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em         TIMESTAMP,
    PRIMARY KEY (modelo, serie, numero, cliente_id)
);

CREATE TABLE notas_saida_itens (
    modelo              VARCHAR(3)    NOT NULL,
    serie               VARCHAR(3)    NOT NULL,
    numero              VARCHAR(9)    NOT NULL,
    cliente_id          BIGINT        NOT NULL,
    produto_id          BIGINT        NOT NULL REFERENCES produtos(id),
    descricao           VARCHAR(150)  NOT NULL,
    quantidade          INTEGER       NOT NULL CHECK (quantidade > 0),
    valor_unitario      DECIMAL(12,2) NOT NULL CHECK (valor_unitario >= 0),
    desconto_percentual DECIMAL(5,2)  NOT NULL DEFAULT 0,
    desconto_unitario   DECIMAL(12,2) NOT NULL DEFAULT 0,
    desconto_valor      DECIMAL(12,2) NOT NULL DEFAULT 0,
    valor_total         DECIMAL(12,2) NOT NULL,
    PRIMARY KEY (modelo, serie, numero, cliente_id, produto_id),
    FOREIGN KEY (modelo, serie, numero, cliente_id) REFERENCES notas_saida (modelo, serie, numero, cliente_id) ON DELETE CASCADE
);

CREATE TABLE notas_servico (
    modelo                VARCHAR(3)    NOT NULL CHECK (modelo ~ '^[0-9]{1,3}$'),
    serie                 VARCHAR(3)    NOT NULL CHECK (serie ~ '^[0-9]{1,3}$'),
    numero                VARCHAR(9)    NOT NULL CHECK (numero ~ '^[0-9]{1,9}$'),
    cliente_id            BIGINT        NOT NULL REFERENCES clientes(id),
    data_emissao          DATE          NOT NULL,
    valor_itens           DECIMAL(12,2) NOT NULL DEFAULT 0,
    valor_desconto        DECIMAL(12,2) NOT NULL DEFAULT 0,
    valor_total           DECIMAL(12,2) NOT NULL DEFAULT 0,
    condicao_pagamento_id BIGINT        REFERENCES condicoes_pagamento(id),
    observacoes           VARCHAR(500),
    situacao              VARCHAR(20)   NOT NULL DEFAULT 'PENDENTE' CHECK (situacao IN ('PENDENTE', 'CONFERIDA', 'CANCELADA')),
    motivo_cancelamento   VARCHAR(300),
    cancelado_em          TIMESTAMP,
    criado_em             TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em         TIMESTAMP,
    PRIMARY KEY (modelo, serie, numero, cliente_id)
);

CREATE TABLE notas_servico_itens (
    modelo              VARCHAR(3)    NOT NULL,
    serie               VARCHAR(3)    NOT NULL,
    numero              VARCHAR(9)    NOT NULL,
    cliente_id          BIGINT        NOT NULL,
    servico_id          BIGINT        NOT NULL REFERENCES servicos(id),
    descricao           VARCHAR(150)  NOT NULL,
    quantidade          INTEGER       NOT NULL CHECK (quantidade > 0),
    valor_unitario      DECIMAL(12,2) NOT NULL CHECK (valor_unitario >= 0),
    desconto_percentual DECIMAL(5,2)  NOT NULL DEFAULT 0,
    desconto_unitario   DECIMAL(12,2) NOT NULL DEFAULT 0,
    desconto_valor      DECIMAL(12,2) NOT NULL DEFAULT 0,
    valor_total         DECIMAL(12,2) NOT NULL,
    PRIMARY KEY (modelo, serie, numero, cliente_id, servico_id),
    FOREIGN KEY (modelo, serie, numero, cliente_id) REFERENCES notas_servico (modelo, serie, numero, cliente_id) ON DELETE CASCADE
);

CREATE TABLE contas_pagar (
    id                     BIGSERIAL     PRIMARY KEY,
    descricao              VARCHAR(200),
    valor                  DECIMAL(12,2) NOT NULL CHECK (valor > 0),
    data_vencimento        DATE          NOT NULL,
    data_pagamento         DATE,
    percentual_desconto    DECIMAL(5,2)  NOT NULL DEFAULT 0,
    percentual_multa       DECIMAL(5,2)  NOT NULL DEFAULT 0,
    percentual_juro        DECIMAL(5,2)  NOT NULL DEFAULT 0,
    valor_desconto         DECIMAL(12,2) NOT NULL DEFAULT 0,
    valor_multa            DECIMAL(12,2) NOT NULL DEFAULT 0,
    valor_juro             DECIMAL(12,2) NOT NULL DEFAULT 0,
    valor_pago             DECIMAL(12,2),
    situacao               VARCHAR(20)   NOT NULL DEFAULT 'ABERTA' CHECK (situacao IN ('ABERTA', 'PAGA', 'CANCELADA')),
    ativo                  BOOLEAN       NOT NULL DEFAULT TRUE,
    criado_em              TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em          TIMESTAMP,
    fornecedor_id          BIGINT REFERENCES fornecedores(id),
    parcela_id             BIGINT REFERENCES parcelas(id),
    forma_pagamento_id     BIGINT REFERENCES formas_pagamento(id),
    nota_numero            INTEGER,
    nota_serie             INTEGER,
    nota_modelo            INTEGER,
    nota_fornecedor_id     BIGINT,
    avulsa_modelo          VARCHAR(3),
    avulsa_serie           VARCHAR(3),
    avulsa_numero          VARCHAR(9),
    data_emissao           DATE,
    numero_parcela         INTEGER,
    total_parcelas         INTEGER,
    observacoes            VARCHAR(500),
    CONSTRAINT ck_contas_pagar_avulsa CHECK (
        (avulsa_numero IS NULL AND avulsa_serie IS NULL AND avulsa_modelo IS NULL)
        OR (avulsa_numero IS NOT NULL AND avulsa_serie IS NOT NULL AND avulsa_modelo IS NOT NULL AND fornecedor_id IS NOT NULL)),
    CONSTRAINT ck_contas_pagar_nota CHECK (
        (nota_numero IS NULL AND nota_serie IS NULL AND nota_modelo IS NULL AND nota_fornecedor_id IS NULL)
        OR (nota_numero IS NOT NULL AND nota_serie IS NOT NULL AND nota_modelo IS NOT NULL AND nota_fornecedor_id IS NOT NULL)),
    FOREIGN KEY (nota_numero, nota_serie, nota_modelo, nota_fornecedor_id)
        REFERENCES notas_entrada (numero, serie, modelo, fornecedor_id)
);
CREATE INDEX idx_contas_pagar_nota ON contas_pagar (nota_fornecedor_id, nota_modelo, nota_serie, nota_numero);
CREATE INDEX idx_contas_pagar_avulsa ON contas_pagar (fornecedor_id, avulsa_modelo, avulsa_serie, avulsa_numero);

CREATE TABLE contas_receber (
    id                   BIGSERIAL     PRIMARY KEY,
    descricao            VARCHAR(200),
    valor                DECIMAL(10,2) NOT NULL,
    data_vencimento      DATE          NOT NULL,
    data_recebimento     DATE,
    percentual_desconto  DECIMAL(5,2)  NOT NULL DEFAULT 0,
    percentual_multa     DECIMAL(5,2)  NOT NULL DEFAULT 0,
    percentual_juro      DECIMAL(5,2)  NOT NULL DEFAULT 0,
    valor_desconto       DECIMAL(10,2) NOT NULL DEFAULT 0,
    valor_multa          DECIMAL(10,2) NOT NULL DEFAULT 0,
    valor_juro           DECIMAL(10,2) NOT NULL DEFAULT 0,
    valor_recebido       DECIMAL(10,2),
    situacao             VARCHAR(20)   NOT NULL DEFAULT 'ABERTA',
    ativo                BOOLEAN       NOT NULL DEFAULT TRUE,
    criado_em            TIMESTAMP     NOT NULL DEFAULT NOW(),
    atualizado_em        TIMESTAMP,
    cliente_id           BIGINT REFERENCES clientes(id),
    parcela_id           BIGINT REFERENCES parcelas(id),
    tipo_nota            VARCHAR(10)   CHECK (tipo_nota IN ('PRODUTO', 'SERVICO')),
    nota_modelo          VARCHAR(3),
    nota_serie           VARCHAR(3),
    nota_numero          VARCHAR(9),
    nota_cliente_id      BIGINT,
    data_emissao         DATE,
    numero_parcela       INTEGER,
    total_parcelas       INTEGER,
    forma_pagamento_id   BIGINT REFERENCES formas_pagamento(id),
    nota_fiscal_saida_id BIGINT REFERENCES notas_fiscais_saida(id)
);
CREATE INDEX idx_contas_receber_nota ON contas_receber (tipo_nota, nota_cliente_id, nota_modelo, nota_serie, nota_numero);

-- ============================================================
-- Estoque
-- ============================================================

CREATE TABLE movimentacoes_estoque (
    id               BIGSERIAL     PRIMARY KEY,
    produto_id       BIGINT        NOT NULL REFERENCES produtos(id),
    tipo             VARCHAR(10)   NOT NULL CHECK (tipo IN ('ENTRADA', 'SAIDA')),
    quantidade       DECIMAL(10,3) NOT NULL,
    saldo_anterior   INTEGER,
    saldo_resultante INTEGER       NOT NULL,
    custo_unitario   DECIMAL(12,4),
    custo_medio_anterior  DECIMAL(12,4),
    custo_medio_posterior DECIMAL(12,4),
    origem_tipo      VARCHAR(20),
    origem_id        BIGINT,
    documento        VARCHAR(120),
    criado_em        TIMESTAMP     NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_movimentacoes_estoque_produto ON movimentacoes_estoque (produto_id);

-- ============================================================
-- Log de ações
-- ============================================================

CREATE TABLE logs_sistema (
    id        BIGSERIAL    PRIMARY KEY,
    entidade  VARCHAR(40)  NOT NULL,
    acao      VARCHAR(20)  NOT NULL,
    descricao VARCHAR(300),
    criado_em TIMESTAMP    NOT NULL DEFAULT NOW()
);
