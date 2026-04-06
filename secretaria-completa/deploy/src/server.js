// ============================================================
//  SERVIDOR PRINCIPAL — Secretária Virtual
//  Recebe webhook Z-API → Claude API → responde no WhatsApp
// ============================================================

import 'dotenv/config'
import express from 'express'
import Anthropic from '@anthropic-ai/sdk'
import { tools } from './tools/definitions.js'
import { executarTool } from './tools/executor.js'
import { buildSystemPrompt } from './prompts/system.js'

const app = express()
app.use(express.json())

const claude = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

// Histórico de conversa por telefone (em memória — reinicia com o servidor)
// Para produção, persista no Supabase ou Redis
const historicos = new Map()
const MAX_HISTORICO = 20  // últimas 20 mensagens por conversa

// ─── WhatsApp helpers ──────────────────────────────────────

async function enviarMensagem(telefone, texto) {
  const url = `https://api.z-api.io/instances/${process.env.ZAPI_INSTANCE_ID}/token/${process.env.ZAPI_TOKEN}/send-text`
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'client-token': process.env.ZAPI_CLIENT_TOKEN
    },
    body: JSON.stringify({ phone: telefone, message: texto })
  })
  const json = await resp.json()
  if (!resp.ok) console.error('Erro Z-API:', json)
  return json
}

// ─── Loop principal da IA ──────────────────────────────────

async function processarMensagem(telefone, mensagem) {
  // Carrega histórico da conversa
  if (!historicos.has(telefone)) historicos.set(telefone, [])
  const historico = historicos.get(telefone)

  // Adiciona mensagem da dona
  historico.push({ role: 'user', content: mensagem })

  // Mantém histórico nos últimos N turnos
  while (historico.length > MAX_HISTORICO) historico.shift()

  const hoje = new Date().toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
  })

  let messages = [...historico]

  // Loop agentic — Claude pode chamar múltiplas tools em sequência
  while (true) {
    const response = await claude.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      system: buildSystemPrompt(hoje),
      tools,
      messages
    })

    // Adiciona resposta ao contexto
    messages.push({ role: 'assistant', content: response.content })

    // Se parou sem chamar tool → resposta final
    if (response.stop_reason === 'end_turn') {
      const texto = response.content
        .filter(b => b.type === 'text')
        .map(b => b.text)
        .join('')
      historico.push({ role: 'assistant', content: response.content })
      return texto
    }

    // Executa as tools solicitadas
    if (response.stop_reason === 'tool_use') {
      const resultados = []

      for (const bloco of response.content) {
        if (bloco.type !== 'tool_use') continue

        console.log(`[tool] ${bloco.name}`, JSON.stringify(bloco.input))
        const resultado = await executarTool(bloco.name, bloco.input)
        console.log(`[resultado] ${resultado.slice(0, 120)}...`)

        resultados.push({
          type: 'tool_result',
          tool_use_id: bloco.id,
          content: resultado
        })
      }

      // Devolve os resultados para a Claude continuar
      messages.push({ role: 'user', content: resultados })
      continue
    }

    // Caso inesperado
    break
  }

  return 'Desculpa, não consegui processar sua mensagem. Tenta de novo?'
}

// ─── Webhook Z-API ─────────────────────────────────────────

app.post('/webhook', async (req, res) => {
  res.sendStatus(200)  // Responde imediatamente (Z-API não espera)

  try {
    const payload = req.body

    // Ignora mensagens do próprio bot ou de grupos
    if (payload.fromMe || payload.isGroup) return

    const telefone = payload.phone?.replace(/\D/g, '')
    const mensagem = payload.text?.message

    if (!telefone || !mensagem) return

    // Segurança: só a dona pode usar a secretária
    const donaFone = process.env.DONA_TELEFONE?.replace(/\D/g, '')
    if (telefone !== donaFone) {
      console.log(`[bloqueado] Mensagem de número não autorizado: ${telefone}`)
      return
    }

    console.log(`[entrada] ${telefone}: ${mensagem}`)

    const resposta = await processarMensagem(telefone, mensagem)

    console.log(`[saída] ${resposta.slice(0, 120)}`)
    await enviarMensagem(telefone, resposta)

  } catch (err) {
    console.error('[erro webhook]', err)
  }
})

// ─── Health check ──────────────────────────────────────────

app.get('/health', (_, res) => res.json({
  status: 'ok',
  timestamp: new Date().toISOString(),
  historicos_ativos: historicos.size
}))

// ─── Limpa histórico antigo a cada hora ────────────────────

setInterval(() => {
  const limite = Date.now() - 3 * 60 * 60 * 1000  // 3 horas
  // Nota: para limpeza por tempo, persista timestamps com o histórico
  if (historicos.size > 100) historicos.clear()
}, 60 * 60 * 1000)

// ─── Start ─────────────────────────────────────────────────

const PORT = process.env.PORT || 3000
app.listen(PORT, () => {
  console.log(`\n✓ Secretária virtual rodando na porta ${PORT}`)
  console.log(`✓ Webhook: POST /webhook`)
  console.log(`✓ Health:  GET  /health`)
  console.log(`✓ Dona autorizada: ${process.env.DONA_TELEFONE}\n`)
})
