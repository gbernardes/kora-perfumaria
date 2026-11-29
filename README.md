# Kora — Gestão de Perfumaria

Sistema web completo para uma perfumaria controlar **estoque, vendas, fiados e equipe**, com dois perfis de acesso: **gerente** e **vendedor**.

Interface escura com detalhes em dourado e violeta, valores em **Real (R$)** e datas no padrão brasileiro. Layout responsivo (mesa e celular).

> **Quero colocar no ar de graça?** Siga o [DEPLOY.md](DEPLOY.md): Render + Neon, sem cartão de crédito. O projeto já vem com `render.yaml` para publicação automática.
>
> **Vai enviar seu estoque?** Preencha o `MODELO_ESTOQUE.csv` e veja o [COMO_ENVIAR_ESTOQUE.md](COMO_ENVIAR_ESTOQUE.md).

---

## O que o sistema faz

| Área | Recursos |
| --- | --- |
| **Login e sessão** | E-mail + senha, sessão persistente (JWT), logout, troca da própria senha |
| **Perfis** | Gerente vê tudo; vendedor vê apenas as próprias vendas e fiados |
| **Produtos** | Cadastro, edição, exclusão segura, reposição/ajuste de estoque, estoque mínimo por produto |
| **Vendas** | Produto, quantidade, dinheiro / PIX / cartão / fiado, baixa automática de estoque, histórico com filtros |
| **Fiados** | Cliente + telefone, parcelas, juros por faixa, vencimentos mensais, baixa de parcelas, atrasos |
| **Dashboard** | Faturamento, lucro, juros, fiados a receber, ranking de vendedores e produtos, estoque baixo, gráficos |
| **Relatórios** | CSV de vendas, fiados por cliente e estoque; tabelas na tela; impressão |
| **Configurações** | Faixas de juros do fiado e estoque mínimo padrão |
| **Equipe** | Criar/editar usuários, redefinir senha, ativar/desativar acesso |

---

## Stack

- **Frontend:** React 18, TypeScript, Vite 5, Tailwind CSS 3, componentes no estilo shadcn/ui (feitos à mão), Recharts, Lucide.
- **Backend:** Node.js, Express, TypeScript, Prisma 6, PostgreSQL, JWT, bcryptjs, Zod.
- **Banco:** PostgreSQL — use o gratuito do [Neon](https://neon.tech) na nuvem e no desenvolvimento.
- Sem serviços externos obrigatórios.

---

## Estrutura

```
.
├── client/                  # React + Vite
│   ├── src/
│   │   ├── components/      # layout, componentes comuns e UI
│   │   ├── contexts/        # AuthContext
│   │   ├── lib/             # api, tipos, formatação, utils
│   │   └── pages/           # Login, Dashboard, Vendas, NovaVenda,
│   │                        # Fiados, Produtos, Relatórios, Usuários, Config.
│   └── .env.example
├── server/                  # API Express + Prisma
│   ├── prisma/
│   │   ├── schema.prisma    # modelo de dados
│   │   ├── seed.ts          # usuários, configurações e produtos demo
│   │   └── (banco externo: PostgreSQL/Neon)
│   └── src/
│       ├── lib/             # datas, CSV, serializers, HTTP
│       ├── middleware/      # autenticação e permissões
│       ├── routes/          # auth, produtos, vendas, fiados, ...
│       └── services/        # regras do fiado (juros, parcelas, status)
├── database/schema.sql      # DDL SQL equivalente + seed do gerente
├── package.json             # scripts da raiz (setup/dev/build/start)
└── README.md
```

---

## Como rodar

### Pré-requisitos

- **Node.js 18 ou superior** (recomendado 20+)
- npm

### Instalação rápida

Na raiz do projeto:

```bash
cmd /c copy server\.env.example server\.env   # cole sua DATABASE_URL do Neon no arquivo
cmd /c npm run setup      # instala server e client, cria as tabelas e roda o seed
cmd /c npm run dev        # sobe API (3333) + frontend (5173)
```

Abra **http://localhost:5173**.

> Antes do `setup`, edite `server/.env` e informe a `DATABASE_URL` do seu PostgreSQL.
> O `npm run setup` instala as dependências, roda `prisma db push` e o seed.
> No Windows use `cmd /c` porque o PowerShell pode bloquear os scripts do npm.

### Rodar separadamente

```bash
# API
cd server
npm install
npm run dev              # http://localhost:3333

# Frontend (outro terminal)
cd client
npm install
npm run dev              # http://localhost:5173
```

### Produção

```bash
npm run build            # compila a API e gera o build do frontend
npm start                # API serve o frontend em http://localhost:3333
```

O Express detecta `client/dist` e serve o SPA automaticamente.

Para publicar de graça (Render + Neon), veja o passo a passo em **[DEPLOY.md](DEPLOY.md)**.

---

## Credenciais de demonstração

| Perfil | E-mail | Senha |
| --- | --- | --- |
| **Gerente** | `admin@perfumaria.com` | `200211` |
| **Vendedor** | `vendedor@perfumaria.com` | `vendedor123` |

A tela de login tem botões **Gerente** e **Vendedor** que preenchem as credenciais.

O seed também cria 6 perfumes de exemplo e as faixas de juros padrão (10% / 15% / 20%).

Para recriar o banco do zero (apaga os dados):

```bash
npm run db:reset
```

---

## Regras de negócio

### Perfis e segurança

- **Gerente:** acesso total — dashboard, produtos, relatórios, equipe, configurações, todas as vendas e fiados.
- **Vendedor:** apenas **suas** vendas, seus fiados, catálogo de produtos e novas vendas.
- O vendedor **nunca recebe** preço de custo, lucro ou faturamento geral — o filtro é feito **no servidor**, não apenas na tela.
- Rotas de gerente respondem **403** para vendedor; dados de outro vendedor também.
- Vendedor só dá baixa em parcelas de fiados das próprias vendas. Desfazer baixa é exclusivo do gerente.

### Fiado

As regras completas estão comentadas em `server/src/services/fiado.ts`.

1. **Juros por faixa de parcelas**, configuráveis em *Configurações*. Padrão:
   - 1 a 2 parcelas → **10%**
   - 3 a 4 parcelas → **15%**
   - 5 ou mais → **20%**
2. `valorComJuros = valorOriginal × (1 + taxa/100)`.
3. As parcelas são iguais; a **última absorve a diferença de centavos** para fechar exatamente o total.
4. Vencimentos são **mensais** a partir da primeira parcela. Ex.: 10/03 → 10/04 → 10/05. Dias que não existem no mês são ajustados para o último dia (31/01 → 28/02).
5. A taxa é **congelada no momento da venda**: mudar as configurações não altera fiados antigos.
6. O **status nunca é gravado** no banco; é calculado pelas parcelas:
   - todas pagas → **pago**
   - alguma vencida e não paga → **atrasado**
   - caso contrário → **pendente**
7. A parcela vence no **fim do dia** do vencimento (só conta como atrasada no dia seguinte).
8. Os **juros não entram no lucro bruto** dos produtos; aparecem separados como receita financeira no dashboard.

### Estoque

- A baixa é feita em **transação** junto com a venda; não existe venda sem estoque suficiente.
- Cada produto tem seu **estoque mínimo**; no ou abaixo dele entra no alerta e no dashboard.
- **Repor** soma unidades; **ajustar** define o valor exato (inclusive zero).
- Ao excluir um produto:
  - sem vendas vinculadas → exclusão real;
  - com vendas → vira **inativo** (soft delete), preservando o histórico financeiro.
- Produtos inativos somem do catálogo do vendedor, mas continuam nos relatórios.

### Vendas e histórico

- Cada venda guarda **snapshot** de `valorUnitario` e `custoUnitario`, então mudanças futuras de preço não reescrevem o passado.
- O lucro é calculado por venda: `(valorUnitario − custoUnitario) × quantidade`.
- O faturamento considera o valor efetivamente cobrado (com juros, no caso de fiado).

---

## Endpoints principais

Base: `http://localhost:3333/api` (ou `https://kora-perfumaria.onrender.com/api` em produção)

| Método | Rota | Acesso |
| --- | --- | --- |
| POST | `/auth/login` | público |
| GET | `/auth/me` | autenticado |
| POST | `/auth/alterar-senha` | autenticado |
| GET/POST/PUT/DELETE | `/produtos` | leitura: todos; escrita: gerente |
| PATCH | `/produtos/:id/estoque` | gerente |
| PATCH | `/produtos/:id/reativar` | gerente |
| GET/POST | `/vendas` | autenticado (vendedor vê as próprias) |
| GET | `/vendas/resumo` | autenticado |
| GET | `/fiados` | autenticado (vendedor vê os próprios) |
| POST | `/fiados/simular` | autenticado |
| PATCH | `/fiados/parcelas/:id/pagar` | dono da venda ou gerente |
| GET | `/dashboard?de=YYYY-MM-DD&ate=YYYY-MM-DD` | gerente |
| GET | `/relatorios/vendas.csv` | todos (vendedor só as próprias, sem custo) |
| GET | `/relatorios/fiados.csv` | todos (vendedor só os próprios) |
| GET | `/relatorios/estoque.csv` | gerente |
| GET/PUT | `/configuracoes` | gerente |
| GET/POST/PUT | `/usuarios` | gerente |

---

## Scripts

### Raiz

| Comando | O que faz |
| --- | --- |
| `npm run setup` | instala tudo, cria as tabelas e roda o seed |
| `npm run db:deploy` | `db push` + seed (usado pelo Render no build) |
| `npm run dev` | API + frontend em paralelo |
| `npm run build` | compila API e frontend |
| `npm start` | sobe a API servindo o build do frontend |
| `npm run db:seed` | roda o seed novamente |
| `npm run db:reset` | apaga e recria o banco + seed |

### Servidor

`npm run dev`, `npm run build`, `npm start`, `npm run db:push`, `npm run db:seed`, `npm run db:reset`, `npm run db:studio`.

### Cliente

`npm run dev`, `npm run build`, `npm run preview`, `npm run typecheck`.

---

## Banco de dados e SQL

- O **Prisma é a fonte de verdade** do modelo. O schema está em `server/prisma/schema.prisma`.
- `database/schema.sql` traz o **DDL SQL equivalente** (tabelas, índices, seed do gerente e configurações) para consulta, auditoria ou migração.
- O PostgreSQL guarda `DateTime` como `timestamp`; o SQL em `database/schema.sql` continua como referência.
- Backup: `pg_dump "SUA_DATABASE_URL" > backup.sql` (detalhes em `DEPLOY.md`).
- O seed é idempotente e **nunca sobrescreve senhas já cadastradas**, então é seguro rodá-lo a cada deploy.

---

## Notas para produção

1. Troque `JWT_SECRET` em `server/.env` por um segredo longo e aleatório.
2. Defina `CORS_ORIGIN` com o domínio do frontend (separar por vírgula se houver mais de um).
3. Use HTTPS (proxy reverso como Nginx/Caddy) e sirva o build com `npm run build && npm start`.
4. Faça backup regular do banco e teste a restauração.
5. Para múltiplas lojas ou alto volume, migre para PostgreSQL e configure log/rate limit.
6. Senhas são armazenadas com **bcrypt**; nunca são devolvidas pela API.

---

## Limitações conhecidas

- O sistema foi pensado para **uma loja** com banco PostgreSQL (sem fila/redis).
- Não há emissão de nota fiscal nem integração com maquininha/gateway.
- O fiado é controle interno de crédito da loja; não há cobrança automática.
- A data de referência segue o fuso **America/São_Paulo** nas consultas por período.

---

Feito para vender mais e cobrar melhor. ✦
