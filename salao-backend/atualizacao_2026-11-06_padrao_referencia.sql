-- Atualização do banco salao_db (06/11/2026): regras e módulos do projeto de referência.
-- Para bancos que já aplicaram as atualizações anteriores (inclusive a de 30/10). NÃO apaga dados.
-- Execute dentro do salao_db:   psql -U postgres -d salao_db -1 -v ON_ERROR_STOP=1 -f atualizacao_2026-11-06_padrao_referencia.sql
-- (num banco novo use só o schema.sql, que já inclui tudo isto)
-- IMPORTANTE: rode ANTES de subir o backend novo (o Hibernate valida as colunas na inicialização).

-- 1) Nota de Entrada: tipo de frete passa a aceitar "Outros" (OUT)
ALTER TABLE notas_entrada DROP CONSTRAINT IF EXISTS notas_entrada_tipo_frete_check;
ALTER TABLE notas_entrada ADD CONSTRAINT notas_entrada_tipo_frete_check CHECK (tipo_frete IN ('CIF', 'FOB', 'OUT'));

-- 2) Registros (tela de logs): entidades com o mesmo nome dos novos registros automáticos dos cadastros
UPDATE logs_sistema SET entidade = 'Notas de Entrada'  WHERE entidade = 'NotaEntrada';
UPDATE logs_sistema SET entidade = 'Pedidos de Compra' WHERE entidade = 'PedidoCompra';

-- 3) Contas a Pagar Avulsa: documento do fornecedor sem nota, lançado em parcelas
ALTER TABLE contas_pagar ADD COLUMN IF NOT EXISTS avulsa_modelo  VARCHAR(3);
ALTER TABLE contas_pagar ADD COLUMN IF NOT EXISTS avulsa_serie   VARCHAR(3);
ALTER TABLE contas_pagar ADD COLUMN IF NOT EXISTS avulsa_numero  VARCHAR(9);
ALTER TABLE contas_pagar ADD COLUMN IF NOT EXISTS data_emissao   DATE;
ALTER TABLE contas_pagar ADD COLUMN IF NOT EXISTS numero_parcela INTEGER;
ALTER TABLE contas_pagar ADD COLUMN IF NOT EXISTS total_parcelas INTEGER;
ALTER TABLE contas_pagar ADD COLUMN IF NOT EXISTS observacoes    VARCHAR(500);
ALTER TABLE contas_pagar DROP CONSTRAINT IF EXISTS ck_contas_pagar_avulsa;
ALTER TABLE contas_pagar ADD CONSTRAINT ck_contas_pagar_avulsa CHECK (
    (avulsa_numero IS NULL AND avulsa_serie IS NULL AND avulsa_modelo IS NULL)
    OR (avulsa_numero IS NOT NULL AND avulsa_serie IS NOT NULL AND avulsa_modelo IS NOT NULL AND fornecedor_id IS NOT NULL));
CREATE INDEX IF NOT EXISTS idx_contas_pagar_avulsa ON contas_pagar (fornecedor_id, avulsa_modelo, avulsa_serie, avulsa_numero);

-- 4) Nota de Saída e Nota de Serviço como documentos (chave Modelo + Série + Número + Cliente)
-- ============================================================
-- Nota de Saída (produtos) e Nota de Serviço: documentos com chave Modelo + Série + Número + Cliente
-- (texto, como no projeto de referência; a série tem no máximo 3 dígitos).
-- PENDENTE -> CONFERIDA (gera contas a receber; a de saída baixa o estoque) -> CANCELADA (com motivo)
-- ============================================================
CREATE TABLE IF NOT EXISTS notas_saida (
    modelo                VARCHAR(3)    NOT NULL CHECK (modelo ~ '^[0-9]{1,3}$'),
    serie                 VARCHAR(3)    NOT NULL CHECK (serie ~ '^[0-9]{1,3}$'),
    numero                VARCHAR(9)    NOT NULL CHECK (numero ~ '^[0-9]{1,9}$'),
    cliente_id            BIGINT        NOT NULL REFERENCES clientes(id),
    data_emissao          DATE          NOT NULL,
    data_saida            DATE,
    tipo_frete            VARCHAR(3)    CHECK (tipo_frete IN ('CIF', 'FOB', 'OUT')),  -- OUT = outros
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

CREATE TABLE IF NOT EXISTS notas_saida_itens (
    modelo              VARCHAR(3)    NOT NULL,
    serie               VARCHAR(3)    NOT NULL,
    numero              VARCHAR(9)    NOT NULL,
    cliente_id          BIGINT        NOT NULL,
    produto_id          BIGINT        NOT NULL REFERENCES produtos(id),
    descricao           VARCHAR(150)  NOT NULL,          -- nome do produto na emissão
    quantidade          INTEGER       NOT NULL CHECK (quantidade > 0),
    valor_unitario      DECIMAL(12,2) NOT NULL CHECK (valor_unitario >= 0),
    desconto_percentual DECIMAL(5,2)  NOT NULL DEFAULT 0,
    desconto_unitario   DECIMAL(12,2) NOT NULL DEFAULT 0, -- o desconto sai do valor unitário
    desconto_valor      DECIMAL(12,2) NOT NULL DEFAULT 0, -- desconto unitário x quantidade
    valor_total         DECIMAL(12,2) NOT NULL,
    PRIMARY KEY (modelo, serie, numero, cliente_id, produto_id),
    FOREIGN KEY (modelo, serie, numero, cliente_id) REFERENCES notas_saida (modelo, serie, numero, cliente_id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS notas_servico (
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

CREATE TABLE IF NOT EXISTS notas_servico_itens (
    modelo              VARCHAR(3)    NOT NULL,
    serie               VARCHAR(3)    NOT NULL,
    numero              VARCHAR(9)    NOT NULL,
    cliente_id          BIGINT        NOT NULL,
    servico_id          BIGINT        NOT NULL REFERENCES servicos(id),
    descricao           VARCHAR(150)  NOT NULL,          -- nome do serviço na emissão
    quantidade          INTEGER       NOT NULL CHECK (quantidade > 0),
    valor_unitario      DECIMAL(12,2) NOT NULL CHECK (valor_unitario >= 0),
    desconto_percentual DECIMAL(5,2)  NOT NULL DEFAULT 0,
    desconto_unitario   DECIMAL(12,2) NOT NULL DEFAULT 0,
    desconto_valor      DECIMAL(12,2) NOT NULL DEFAULT 0,
    valor_total         DECIMAL(12,2) NOT NULL,
    PRIMARY KEY (modelo, serie, numero, cliente_id, servico_id),
    FOREIGN KEY (modelo, serie, numero, cliente_id) REFERENCES notas_servico (modelo, serie, numero, cliente_id) ON DELETE CASCADE
);


-- 5) Contas a Receber: Tipo (Produto/Serviço), nota de origem, parcela e forma de pagamento
ALTER TABLE contas_receber ADD COLUMN IF NOT EXISTS tipo_nota          VARCHAR(10);
ALTER TABLE contas_receber ADD COLUMN IF NOT EXISTS nota_modelo        VARCHAR(3);
ALTER TABLE contas_receber ADD COLUMN IF NOT EXISTS nota_serie         VARCHAR(3);
ALTER TABLE contas_receber ADD COLUMN IF NOT EXISTS nota_numero        VARCHAR(9);
ALTER TABLE contas_receber ADD COLUMN IF NOT EXISTS nota_cliente_id    BIGINT;
ALTER TABLE contas_receber ADD COLUMN IF NOT EXISTS data_emissao       DATE;
ALTER TABLE contas_receber ADD COLUMN IF NOT EXISTS numero_parcela     INTEGER;
ALTER TABLE contas_receber ADD COLUMN IF NOT EXISTS total_parcelas     INTEGER;
ALTER TABLE contas_receber ADD COLUMN IF NOT EXISTS forma_pagamento_id BIGINT REFERENCES formas_pagamento(id);
ALTER TABLE contas_receber DROP CONSTRAINT IF EXISTS contas_receber_tipo_nota_check;
ALTER TABLE contas_receber ADD CONSTRAINT contas_receber_tipo_nota_check CHECK (tipo_nota IN ('PRODUTO', 'SERVICO'));
CREATE INDEX IF NOT EXISTS idx_contas_receber_nota ON contas_receber (tipo_nota, nota_cliente_id, nota_modelo, nota_serie, nota_numero);
-- as contas antigas das vendas (NF de saída) são de produto
UPDATE contas_receber SET tipo_nota = 'PRODUTO' WHERE tipo_nota IS NULL AND nota_fiscal_saida_id IS NOT NULL;
