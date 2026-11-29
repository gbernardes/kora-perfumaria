# Como colocar no ar de graça (Render + Neon)

Guia rápido para hospedar a **Kora Perfumaria** sem pagar e sem cartão de crédito.

## Já está publicado

- **Site:** https://kora-perfumaria.onrender.com
- **Repositório:** https://github.com/gbernardes/kora-perfumaria
- **Banco:** Neon, projeto `billowing-snow-13842672` (região `aws-us-east-1`)
- **Serviço Render:** `srv-dc5pg7l6e07s73bkvamg`

> Use a **pasta raiz do projeto** (a que tem `render.yaml` e `DEPLOY.md`). O arquivo
> `kora-perfumaria-para-site.zip` e a pasta com `COMO_SUBIR.md` são uma cópia antiga
> feita para SQLite — não são a versão deste guia.

### Material visual (ilustrativo)

- **Vídeo (36 s):** `remotion-video/out/guia-deploy.mp4`
- **Prints:** `remotion-video/out/passo1-neon.png`, `passo2-github.png`,
  `passo3-render.png` e `passo4-pronto.png`

São animações ilustrativas do fluxo (não uma gravação da sua conta), feitas para
você acompanhar enquanto executa os passos reais nos sites.

- **Neon** — banco PostgreSQL gratuito e permanente (não expira).
- **Render** — roda o site (API + interface) e dá um endereço `https://...onrender.com`.

> O site usa um banco externo porque o disco gratuito do Render é apagado a cada reinício.
> Se usar SQLite na nuvem, você perde produtos, vendas e usuários. Por isso o projeto foi
> convertido para PostgreSQL.

---

## 1. Criar o banco no Neon (5 min)

1. Acesse **https://neon.tech** e crie uma conta (plano Free, não pede cartão).
2. Clique em **New Project**. Nome: `kora`. Escolha a região mais perto do Brasil
   (por exemplo *US East*). Deixe o resto como está e crie.
3. Na tela do projeto, clique em **Connect**.
4. Copie a **connection string** que aparece. É mais ou menos assim:

   ```
   postgresql://neondb_owner:SENHA@ep-xxxxxx.us-east-1.neon.tech/neondb?sslmode=require
   ```

5. Guarde essa string em um bloco de notas. Ela é a sua `DATABASE_URL`.
   Use a **connection string direta** (o host não pode terminar em `-pooler`) —
   a criação das tabelas no deploy funciona melhor assim.

---

## 2. Subir o código para o GitHub (5 min)

1. Crie uma conta no **GitHub** e um repositório novo (pode ser privado), chamado
   `kora-perfumaria`.
2. Abra um terminal na pasta do projeto (a que contém `package.json`, `render.yaml`,
   `server` e `client`) e rode:

   ```bash
   git init
   git add .
   git commit -m "Kora Perfumaria"
   git branch -M main
   git remote add origin https://github.com/SEU-USUARIO/kora-perfumaria.git
   git push -u origin main
   ```

   Substitua `SEU-USUARIO` pelo seu usuário do GitHub.
   O `.gitignore` já evita enviar `node_modules`, senhas (`.env`) e builds.

---

## 3. Publicar no Render (5 min)

1. Acesse **https://render.com** e crie uma conta (plano Free, não pede cartão).
2. No painel: **New → Blueprint**.
3. Conecte sua conta GitHub e escolha o repositório `kora-perfumaria`.
4. O Render vai encontrar o arquivo `render.yaml` automaticamente.
5. Quando pedir, preencha:
   - **DATABASE_URL**: cole a connection string do Neon do passo 1.
   - **JWT_SECRET**: deixe o valor gerado automaticamente (não precisa mexer).
6. Clique em **Apply** e espere o build terminar (2 a 5 minutos).

Pronto! O Render vai mostrar uma URL tipo:

```
https://kora-perfumaria.onrender.com
```

Abra ela no navegador. Na primeira vez o build/banco já ficam prontos, com os
usuários e os perfumes de demonstração criados automaticamente.

---

## 4. Primeiros passos depois de no ar

1. Entre como **gerente**: `admin@perfumaria.com` / `200211`.
2. **Troque a senha do gerente** no menu lateral → *Alterar minha senha*.
   Isso é importante porque a senha padrão é pública.
3. Vá em **Produtos** e cadastre seus perfumes reais (preço que pagou, preço de venda,
   estoque). Delete os produtos de demonstração.
4. Vá em **Equipe** e crie o login dos seus vendedores.
5. Ajuste as **Configurações** (estoque mínimo) se quiser. O fiado não tem juros: você informa o valor combinado na venda.

Sempre que você der `git push`, o Render publica de novo e roda o seed, mas **ele não
apaga seus dados nem reseta senhas** — o seed só cria o que não existe.

---

## Limites do plano gratuito (importante saber)

| Item | Limite | O que isso significa na prática |
| --- | --- | --- |
| Render — web service | Dorme após 15 min sem acesso | O primeiro clique do dia pode demorar ~1 min para abrir |
| Render — horas | 750 h/mês | Uma loja pequena nunca estoura (só gasta horas quando está acordada) |
| Neon — banco | 1 GB e 100 horas de CPU/mês | Mais do que suficiente para milhares de vendas |
| Neon — inatividade | Dorme após 5 min | A primeira consulta acorda em segundos |

Se um dia a loja crescer, os planos pagos começam em cerca de US$ 5–7/mês, mas nada
disso é necessário para começar.

---

## Atualizações e backup

**Atualizar o site:** editou algum arquivo? Faça `git add .`, `git commit` e `git push`.
O Render publica automaticamente.

**Backup do banco:** no seu computador, com `pg_dump` instalado:

```bash
pg_dump "SUA_DATABASE_URL_DO_NEON" > backup.sql
```

Para restaurar:

```bash
psql "SUA_DATABASE_URL_DO_NEON" < backup.sql
```

O Neon também guarda um histórico de alguns dias no painel (**Restore**).

---

## Problemas comuns

| Erro | Causa | Solução |
| --- | --- | --- |
| `Environment variable not found: DATABASE_URL` | Variável não preenchida | Render → seu serviço → Environment → preencher `DATABASE_URL` |
| Site abre mas não loga | `JWT_SECRET` mudou | Deixe o valor gerado pelo Render fixo; se trocar, faça login de novo |
| Página demora muito na primeira visita | Serviço dormiu | Espere ~1 min; é normal no plano free |
| `Build failed` no `prisma generate` | `DATABASE_URL` ausente no build | Confirme a variável no Render e rode o build novamente |

---

## Rodando na sua máquina (opcional)

O projeto agora também usa PostgreSQL localmente. Copie o exemplo e aponte para o
mesmo banco do Neon (ou para um Postgres seu):

```bash
cmd /c copy server\.env.example server\.env
# edite server\.env e cole a DATABASE_URL do Neon
cmd /c npm run setup
cmd /c npm run dev
```

Acesse `http://localhost:5173`. Use um projeto Neon separado para desenvolvimento se
não quiser mexer nos dados da loja publicada.
