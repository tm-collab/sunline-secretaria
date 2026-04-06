// Cole este bloco no início do painel-recepcao.html
// Substitui os dados de exemplo por dados reais do Supabase

const SUPA_URL = 'https://rokouttnwkanonwrjfns.supabase.co'
const SUPA_ANON = 'COLE_AQUI_SUA_NOVA_ANON_KEY'

async function supa(table, query = '') {
  const r = await fetch(`${SUPA_URL}/rest/v1/${table}${query}`, {
    headers: {
      'apikey': SUPA_ANON,
      'Authorization': 'Bearer ' + SUPA_ANON,
      'Content-Type': 'application/json'
    }
  })
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}

async function supaPost(table, body) {
  const r = await fetch(`${SUPA_URL}/rest/v1/${table}`, {
    method: 'POST',
    headers: {
      'apikey': SUPA_ANON,
      'Authorization': 'Bearer ' + SUPA_ANON,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation'
    },
    body: JSON.stringify(body)
  })
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}

async function supaPatch(table, id, body) {
  const r = await fetch(`${SUPA_URL}/rest/v1/${table}?id=eq.${id}`, {
    method: 'PATCH',
    headers: {
      'apikey': SUPA_ANON,
      'Authorization': 'Bearer ' + SUPA_ANON,
      'Content-Type': 'application/json',
      'Prefer': 'return=representation'
    },
    body: JSON.stringify(body)
  })
  if (!r.ok) throw new Error(await r.text())
  return r.json()
}

// ── Carrega agenda do dia ─────────────────────────────────
async function carregarAgendaDia(data) {
  const inicio = data + 'T00:00:00'
  const fim    = data + 'T23:59:59'
  return supa('v_agenda_dia', `?data_hora=gte.${inicio}&data_hora=lte.${fim}&order=data_hora`)
}

// ── Carrega clientes (busca por nome) ─────────────────────
async function buscarClienteReal(nome) {
  return supa('clientes', `?nome=ilike.*${encodeURIComponent(nome)}*&ativo=eq.true&limit=5`)
}

// ── Carrega serviços ativos ───────────────────────────────
async function carregarServicos() {
  return supa('servicos', '?ativo=eq.true&order=nome')
}

// ── Carrega profissionais ─────────────────────────────────
async function carregarProfissionais() {
  return supa('usuarios', `?ativo=eq.true&perfil_id=in.(${await getPerfilId('profissional')})`)
}

async function getPerfilId(nivel) {
  const r = await supa('perfis', `?nivel=eq.${nivel}&select=id`)
  return r.map(x => x.id).join(',')
}

// ── Cria agendamento ──────────────────────────────────────
async function criarAgendamento(dados) {
  return supaPost('agendamentos', {
    cliente_id:      dados.cliente_id,
    profissional_id: dados.profissional_id,
    servico_id:      dados.servico_id,
    data_hora:       dados.data_hora,
    duracao_min:     dados.duracao_min,
    status:          'agendado',
    observacoes:     dados.observacoes || null
  })
}

// ── Cria comanda ──────────────────────────────────────────
async function abrirComanda(cliente_id) {
  return supaPost('comandas', { cliente_id, status: 'aberta' })
}

// ── Adiciona serviço na comanda ───────────────────────────
async function addItemComanda(comanda_id, servico_id, profissional_id, assistente_id, preco) {
  return supaPost('comanda_servicos', {
    comanda_id, servico_id, profissional_id,
    assistente_id: assistente_id || null,
    preco_cobrado: preco
  })
}

// ── Adiciona produto na comanda ───────────────────────────
async function addProdutoComanda(comanda_id, produto_grade_id, qtd, preco) {
  return supaPost('comanda_produtos', {
    comanda_id, produto_grade_id, quantidade: qtd, preco_unitario: preco
  })
}

// ── Registra pagamento ────────────────────────────────────
async function registrarPagamento(comanda_id, forma, valor, parcelas) {
  return supaPost('comanda_pagamentos', { comanda_id, forma, valor, parcelas: parcelas || 1 })
}

// ── Fecha comanda ─────────────────────────────────────────
async function fecharComandaDB(comanda_id, total_servicos, total_produtos, desconto) {
  return supaPatch('comandas', comanda_id, {
    status: 'fechada',
    data_fechamento: new Date().toISOString(),
    total_servicos, total_produtos, desconto
  })
}

// ── Dashboard: faturamento do dia ────────────────────────
async function faturamentoDia(data) {
  const pgtos = await supa('comanda_pagamentos',
    `?select=valor,comandas(data_abertura,status)&comandas.data_abertura=gte.${data}T00:00:00&comandas.data_abertura=lte.${data}T23:59:59&comandas.status=eq.fechada`)
  return pgtos.reduce((s, p) => s + (p.valor || 0), 0)
}

// ── Fiado em aberto ───────────────────────────────────────
async function fiadoAberto() {
  return supa('v_fiado_aberto', '?order=total_em_aberto.desc')
}

// ── Estoque crítico ───────────────────────────────────────
async function estoqueCritico() {
  return supa('v_estoque_critico', '')
}

console.log('✓ Módulo Supabase carregado')
