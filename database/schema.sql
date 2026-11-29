-- ============================================================
-- Kora Perfumaria — criação do banco SQLite + seed inicial
-- ============================================================
-- Este script é uma alternativa ao Prisma (`npm run db:push` + `db:seed`).
-- Ele cria exatamente as mesmas tabelas/índices que o schema Prisma e insere
-- o gerente padrão: admin@perfumaria.com / 200211
--
-- COMO USAR (SQLite CLI):
--   sqlite3 server/prisma/dev.db < database/schema.sql
--
-- Observação: o Prisma armazena campos DateTime como INTEGER (milissegundos
-- desde 1970). Por isso o seed usa strftime('%s','now') * 1000.
-- ============================================================

PRAGMA foreign_keys = ON;

-- ---------- Tabelas ----------

CREATE TABLE IF NOT EXISTS "Usuario" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "perfil" TEXT NOT NULL DEFAULT 'vendedor',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS "Produto" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nome" TEXT NOT NULL,
    "marca" TEXT NOT NULL,
    "volumeMl" INTEGER NOT NULL,
    "genero" TEXT NOT NULL,
    "precoCusto" REAL NOT NULL,
    "precoVenda" REAL NOT NULL,
    "estoque" INTEGER NOT NULL DEFAULT 0,
    "estoqueMinimo" INTEGER NOT NULL DEFAULT 3,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS "Venda" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vendedorId" TEXT NOT NULL,
    "produtoId" TEXT NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "formaPagamento" TEXT NOT NULL,
    "valorUnitario" REAL NOT NULL,
    "custoUnitario" REAL NOT NULL,
    "valorTotal" REAL NOT NULL,
    "ehFiado" BOOLEAN NOT NULL DEFAULT false,
    "dataVenda" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Venda_vendedorId_fkey" FOREIGN KEY ("vendedorId") REFERENCES "Usuario" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Venda_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "Produto" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "Fiado" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "vendaId" TEXT NOT NULL,
    "clienteNome" TEXT NOT NULL,
    "clienteTelefone" TEXT NOT NULL,
    "numParcelas" INTEGER NOT NULL,
    "taxaJuros" REAL NOT NULL,
    "valorOriginal" REAL NOT NULL,
    "valorComJuros" REAL NOT NULL,
    "criadoEm" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Fiado_vendaId_fkey" FOREIGN KEY ("vendaId") REFERENCES "Venda" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "ParcelaFiado" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "fiadoId" TEXT NOT NULL,
    "numero" INTEGER NOT NULL,
    "valor" REAL NOT NULL,
    "dataVencimento" DATETIME NOT NULL,
    "pago" BOOLEAN NOT NULL DEFAULT false,
    "dataPagamento" DATETIME,
    CONSTRAINT "ParcelaFiado_fiadoId_fkey" FOREIGN KEY ("fiadoId") REFERENCES "Fiado" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS "Configuracao" (
    "chave" TEXT NOT NULL PRIMARY KEY,
    "valor" TEXT NOT NULL
);

-- ---------- Índices ----------

CREATE UNIQUE INDEX IF NOT EXISTS "Usuario_email_key" ON "Usuario"("email");
CREATE INDEX IF NOT EXISTS "Usuario_perfil_idx" ON "Usuario"("perfil");
CREATE INDEX IF NOT EXISTS "Produto_nome_idx" ON "Produto"("nome");
CREATE INDEX IF NOT EXISTS "Produto_ativo_idx" ON "Produto"("ativo");
CREATE INDEX IF NOT EXISTS "Venda_vendedorId_idx" ON "Venda"("vendedorId");
CREATE INDEX IF NOT EXISTS "Venda_produtoId_idx" ON "Venda"("produtoId");
CREATE INDEX IF NOT EXISTS "Venda_dataVenda_idx" ON "Venda"("dataVenda");
CREATE UNIQUE INDEX IF NOT EXISTS "Fiado_vendaId_key" ON "Fiado"("vendaId");
CREATE INDEX IF NOT EXISTS "Fiado_clienteNome_idx" ON "Fiado"("clienteNome");
CREATE INDEX IF NOT EXISTS "Fiado_criadoEm_idx" ON "Fiado"("criadoEm");
CREATE INDEX IF NOT EXISTS "ParcelaFiado_dataVencimento_idx" ON "ParcelaFiado"("dataVencimento");
CREATE INDEX IF NOT EXISTS "ParcelaFiado_pago_idx" ON "ParcelaFiado"("pago");
CREATE UNIQUE INDEX IF NOT EXISTS "ParcelaFiado_fiadoId_numero_key" ON "ParcelaFiado"("fiadoId", "numero");

-- ---------- Seed: gerente padrão ----------
-- Senha: 200211 (hash bcrypt, custo 10)
INSERT OR IGNORE INTO "Usuario"
  ("id", "nome", "email", "senhaHash", "perfil", "ativo", "criadoEm")
VALUES
  (
    'seed-gerente-0001',
    'Administrador',
    'admin@perfumaria.com',
    '$2b$10$VwXnJKIFcsM4LqSAHYmeeOhLeoqmUHGLNcXqYlTPr3Q/gYdHexMcy',
    'gerente',
    1,
    CAST(strftime('%s', 'now') AS INTEGER) * 1000
  );

-- ---------- Seed: configurações do fiado ----------
-- Faixas de juros: 1-2x = 10%, 3-4x = 15%, 5x+ = 20%
INSERT OR IGNORE INTO "Configuracao" ("chave", "valor") VALUES
  ('taxas_juros', '[{"min":1,"max":2,"taxa":10},{"min":3,"max":4,"taxa":15},{"min":5,"max":999,"taxa":20}]'),
  ('estoque_minimo_padrao', '3');
