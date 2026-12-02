import 'dotenv/config'
import path from 'path'
import fs from 'fs'
import express from 'express'
import cors from 'cors'
import authRoutes from './routes/auth'
import produtosRoutes from './routes/produtos'
import vendasRoutes from './routes/vendas'
import fiadosRoutes from './routes/fiados'
import dashboardRoutes from './routes/dashboard'
import relatoriosRoutes from './routes/relatorios'
import despesasRoutes from './routes/despesas'
import configuracoesRoutes from './routes/configuracoes'
import usuariosRoutes from './routes/usuarios'
import { tratarErros } from './lib/http'

const app = express()

// Em desenvolvimento o Vite roda em outra porta. Em produção (ou com CORS_ORIGIN)
// restrinja as origens permitidas.
const origens = (process.env.CORS_ORIGIN ?? '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean)
app.use(cors({ origin: origens.length > 0 ? origens : true }))

app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, servico: 'Kora Perfumaria API' })
})

app.use('/api/auth', authRoutes)
app.use('/api/produtos', produtosRoutes)
app.use('/api/vendas', vendasRoutes)
app.use('/api/fiados', fiadosRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/relatorios', relatoriosRoutes)
app.use('/api/despesas', despesasRoutes)
app.use('/api/configuracoes', configuracoesRoutes)
app.use('/api/usuarios', usuariosRoutes)

// Rota de API inexistente (não deve cair no index.html do SPA).
app.use('/api', (_req, res) => {
  res.status(404).json({ erro: 'Rota da API não encontrada.' })
})

// Em produção, serve o build do frontend (npm run build na raiz).
const clientDist = path.resolve(__dirname, '../../client/dist')
if (fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist))
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next()
    res.sendFile(path.join(clientDist, 'index.html'))
  })
}

app.use(tratarErros)

const porta = Number(process.env.PORT) || 3333
app.listen(porta, () => {
  console.log(`\n  ✦ Kora Perfumaria API: http://localhost:${porta}`)
  console.log(`  ✦ Frontend (dev):           http://localhost:5173\n`)
})
