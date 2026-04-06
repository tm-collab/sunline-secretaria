// ============================================================
//  EXECUTOR DE TOOLS — conecta cada tool ao Supabase
// ============================================================

import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
)

// ─── helpers ──────────────────────────────────────────────

function brl(valor) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor || 0)
}

function dataHoraBR(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' })
}

function dataBR(iso) {
  if (!iso) return ''
  const d = new Date(iso + 'T12:00:00')
  return d.toLocaleDateString('pt-BR')
}

// Busca profissional por nome parcial (case insensitive)
async function buscarUsuario(nome) {
  const { data } = await supabase
    .from('usuarios')
    .select('id, nome')
    .ilike('nome', `%${nome}%`)
    .eq('ativo', true)
    .limit(1)
    .single()
  return data
}

// Busca cliente por nome parcial
async function buscarCliente(nome) {
  const { data } = await supabase
    .from('clientes')
    .select('id, nome, telefone, limite_fiado')
    .ilike('nome', `%${nome}%`)
    .eq('ativo', true)
    .limit(1)
    .single()
  return data
}

// Busca serviço por nome parcial
async function buscarServico(nome) {
  const { data } = await supabase
    .from('servicos')
    .select('id, nome, preco, duracao_min')
    .ilike('nome', `%${nome}%`)
    .eq('ativo', true)
    .limit(1)
    .single()
  return data
}

// ─── executores ───────────────────────────────────────────

async function consultar_agenda({ data_inicio, data_fim, profissional_nome }) {
  let query = supabase
    .from('v_agenda_dia')
    .select('*')
    .gte('data_hora', `${data_inicio}T00:00:00`)
    .lte('data_hora', `${data_fim}T23:59:59`)
    .order('data_hora')

  if (profissional_nome) {
    query = query.ilike('profissional', `%${profissional_nome}%`)
  }

  const { data, error } = await query
  if (error) return `Erro ao consultar agenda: ${error.message}`
  if (!data?.length) return `Nenhum agendamento encontrado para o período.`

  const linhas = data.map(a =>
    `• ${dataHoraBR(a.data_hora)} — ${a.cliente} | ${a.servico} | ${a.profissional} [${a.status}]`
  )
  return linhas.join('\n')
}

async function verificar_disponibilidade({ profissional_nome, data, duracao_min = 60 }) {
  const profissional = profissional_nome ? await buscarUsuario(profissional_nome) : null

  let query = supabase
    .from('agendamentos')
    .select('data_hora, duracao_min, profissional_id')
    .gte('data_hora', `${data}T07:00:00`)
    .lte('data_hora', `${data}T20:00:00`)
    .not('status', 'eq', 'cancelado')
    .order('data_hora')

  if (profissional) query = query.eq('profissional_id', profissional.id)

  const { data: agendados } = await query

  // Monta grade de 30 em 30 min (07:00 às 19:30)
  const slots = []
  for (let h = 7; h < 20; h++) {
    for (let m = 0; m < 60; m += 30) {
      const hora = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
      const slotInicio = new Date(`${data}T${hora}:00`)
      const slotFim = new Date(slotInicio.getTime() + duracao_min * 60000)

      const conflito = agendados?.some(ag => {
        const agInicio = new Date(ag.data_hora)
        const agFim = new Date(agInicio.getTime() + ag.duracao_min * 60000)
        return slotInicio < agFim && slotFim > agInicio
      })

      if (!conflito) slots.push(hora)
    }
  }

  if (!slots.length) return `Nenhum horário livre em ${dataBR(data)} para ${duracao_min} minutos.`
  return `Horários livres em ${dataBR(data)}:\n${slots.slice(0, 8).map(s => `• ${s}`).join('\n')}${slots.length > 8 ? `\n...e mais ${slots.length - 8} horários` : ''}`
}

async function criar_agendamento({ cliente_nome, profissional_nome, servico_nome, data_hora, observacoes }) {
  const [cliente, profissional, servico] = await Promise.all([
    buscarCliente(cliente_nome),
    buscarUsuario(profissional_nome),
    buscarServico(servico_nome)
  ])

  if (!cliente) return `Cliente "${cliente_nome}" não encontrada no cadastro.`
  if (!profissional) return `Profissional "${profissional_nome}" não encontrada.`
  if (!servico) return `Serviço "${servico_nome}" não encontrado.`

  const { data, error } = await supabase
    .from('agendamentos')
    .insert({
      cliente_id: cliente.id,
      profissional_id: profissional.id,
      servico_id: servico.id,
      data_hora,
      duracao_min: servico.duracao_min,
      status: 'agendado',
      observacoes,
      criado_por: null  // secretária virtual
    })
    .select()
    .single()

  if (error) return `Erro ao criar agendamento: ${error.message}`
  return `Agendado! ✓\n${cliente.nome} — ${servico.nome} com ${profissional.nome}\n${dataHoraBR(data_hora)}`
}

async function cancelar_agendamento({ agendamento_id, cliente_nome, data_hora, motivo }) {
  let id = agendamento_id

  if (!id && cliente_nome) {
    const cliente = await buscarCliente(cliente_nome)
    if (!cliente) return `Cliente "${cliente_nome}" não encontrada.`

    const { data } = await supabase
      .from('agendamentos')
      .select('id, data_hora, servico_id, profissional_id')
      .eq('cliente_id', cliente.id)
      .gte('data_hora', data_hora ? `${data_hora.slice(0, 10)}T00:00:00` : new Date().toISOString())
      .not('status', 'eq', 'cancelado')
      .order('data_hora')
      .limit(1)
      .single()

    if (!data) return `Agendamento não encontrado para ${cliente_nome}.`
    id = data.id
  }

  const { error } = await supabase
    .from('agendamentos')
    .update({ status: 'cancelado' })
    .eq('id', id)

  if (error) return `Erro ao cancelar: ${error.message}`
  return `Agendamento cancelado.${motivo ? ` Motivo: ${motivo}` : ''}`
}

async function bloquear_agenda({ profissional_nome, data_inicio, data_fim, motivo }) {
  if (profissional_nome.toLowerCase() === 'todas') {
    const { data: profs } = await supabase.from('usuarios').select('id').eq('ativo', true)
    for (const p of profs || []) {
      await supabase.from('bloqueios_agenda').insert({ profissional_id: p.id, data_inicio, data_fim, motivo })
    }
    return `Agenda de todas as profissionais bloqueada.\n${dataHoraBR(data_inicio)} até ${dataHoraBR(data_fim)}${motivo ? `\nMotivo: ${motivo}` : ''}`
  }

  const prof = await buscarUsuario(profissional_nome)
  if (!prof) return `Profissional "${profissional_nome}" não encontrada.`

  const { error } = await supabase.from('bloqueios_agenda').insert({
    profissional_id: prof.id,
    data_inicio,
    data_fim,
    motivo
  })

  if (error) return `Erro ao bloquear: ${error.message}`
  return `Agenda da ${prof.nome} bloqueada.\n${dataHoraBR(data_inicio)} até ${dataHoraBR(data_fim)}${motivo ? `\nMotivo: ${motivo}` : ''}`
}

async function consultar_cliente({ nome, incluir_historico, incluir_pacotes }) {
  const cliente = await buscarCliente(nome)
  if (!cliente) return `Cliente "${nome}" não encontrada.`

  let resposta = `*${cliente.nome}*\nTelefone: ${cliente.telefone || '—'}\nLimite de fiado: ${brl(cliente.limite_fiado)}`

  if (incluir_historico) {
    const { data: hist } = await supabase
      .from('comanda_servicos')
      .select('servicos(nome), profissional:usuarios(nome), comandas(data_abertura)')
      .eq('comandas.cliente_id', cliente.id)
      .order('comandas(data_abertura)', { ascending: false })
      .limit(5)

    if (hist?.length) {
      resposta += '\n\n*Últimos atendimentos:*\n' + hist.map(h =>
        `• ${dataBR(h.comandas?.data_abertura)} — ${h.servicos?.nome} com ${h.profissional?.nome}`
      ).join('\n')
    }
  }

  if (incluir_pacotes) {
    const { data: saldos } = await supabase
      .from('v_pacotes_ativos')
      .select('*')
      .eq('cliente', cliente.nome)

    if (saldos?.length) {
      resposta += '\n\n*Pacotes ativos:*\n' + saldos.map(s =>
        `• ${s.servico}: ${s.sessoes_restantes} sessão(ões) restante(s)${s.data_vencimento ? ` (vence ${dataBR(s.data_vencimento)})` : ''}`
      ).join('\n')
    }
  }

  return resposta
}

async function consultar_fiado({ cliente_nome }) {
  if (cliente_nome) {
    const { data } = await supabase
      .from('v_fiado_aberto')
      .select('*')
      .ilike('cliente', `%${cliente_nome}%`)
      .single()

    if (!data) return `${cliente_nome} não tem fiado em aberto.`
    return `*Fiado de ${data.cliente}*\nEm aberto: ${brl(data.total_em_aberto)}\nLimite: ${brl(data.limite_fiado)} | Disponível: ${brl(data.limite_disponivel)}\nPróximo vencimento: ${data.proximo_vencimento ? dataBR(data.proximo_vencimento) : 'sem data'}`
  }

  const { data } = await supabase.from('v_fiado_aberto').select('*').order('total_em_aberto', { ascending: false })
  if (!data?.length) return `Nenhum fiado em aberto no momento.`

  const total = data.reduce((s, d) => s + (d.total_em_aberto || 0), 0)
  const linhas = data.map(d => `• ${d.cliente}: ${brl(d.total_em_aberto)}${d.proximo_vencimento ? ` (vence ${dataBR(d.proximo_vencimento)})` : ''}`)
  return `*Fiado em aberto — ${data.length} cliente(s)*\nTotal: ${brl(total)}\n\n${linhas.join('\n')}`
}

async function registrar_pagamento_fiado({ cliente_nome, valor, forma }) {
  const { data: fiados } = await supabase
    .from('fiado')
    .select('id, valor_em_aberto, clientes(nome)')
    .ilike('clientes.nome', `%${cliente_nome}%`)
    .eq('quitado', false)
    .order('data_vencimento')

  if (!fiados?.length) return `Nenhum fiado em aberto para ${cliente_nome}.`

  let restante = valor
  const registros = []

  for (const fiado of fiados) {
    if (restante <= 0) break
    const pagar = Math.min(restante, fiado.valor_em_aberto)
    const novoSaldo = fiado.valor_em_aberto - pagar
    const quitado = novoSaldo <= 0

    await supabase.from('fiado_pagamentos').insert({ fiado_id: fiado.id, valor: pagar, forma })
    await supabase.from('fiado').update({ valor_em_aberto: novoSaldo, quitado }).eq('id', fiado.id)

    if (quitado) {
      // Libera comissões retidas por este fiado
      await supabase.from('comissoes').update({ status: 'liberada' }).eq('fiado_id', fiado.id).eq('status', 'pendente')
    }

    registros.push({ pago: pagar, quitado })
    restante -= pagar
  }

  const quitados = registros.filter(r => r.quitado).length
  return `Pagamento registrado!\n${cliente_nome}: ${brl(valor)} via ${forma}\n${quitados > 0 ? `${quitados} fiado(s) quitado(s) — comissões liberadas ✓` : 'Saldo reduzido'}`
}

async function consultar_faturamento({ data_inicio, data_fim, separar_por = 'ambos' }) {
  const { data: pagamentos } = await supabase
    .from('comanda_pagamentos')
    .select('valor, forma, comandas(data_abertura, status)')
    .gte('comandas.data_abertura', `${data_inicio}T00:00:00`)
    .lte('comandas.data_abertura', `${data_fim}T23:59:59`)
    .eq('comandas.status', 'fechada')

  const { data: servicos } = await supabase
    .from('comanda_servicos')
    .select('preco_cobrado, comandas(data_abertura, status)')
    .gte('comandas.data_abertura', `${data_inicio}T00:00:00`)
    .lte('comandas.data_abertura', `${data_fim}T23:59:59`)
    .eq('comandas.status', 'fechada')

  const { data: produtos } = await supabase
    .from('comanda_produtos')
    .select('preco_unitario, quantidade, comandas(data_abertura, status)')
    .gte('comandas.data_abertura', `${data_inicio}T00:00:00`)
    .lte('comandas.data_abertura', `${data_fim}T23:59:59`)
    .eq('comandas.status', 'fechada')

  const totalServicos = (servicos || []).reduce((s, i) => s + (i.preco_cobrado || 0), 0)
  const totalProdutos = (produtos || []).reduce((s, i) => s + (i.preco_unitario * i.quantidade || 0), 0)
  const totalGeral = totalServicos + totalProdutos

  const periodo = data_inicio === data_fim ? dataBR(data_inicio) : `${dataBR(data_inicio)} a ${dataBR(data_fim)}`

  if (separar_por === 'total') return `Faturamento (${periodo}): ${brl(totalGeral)}`

  return `*Faturamento — ${periodo}*\nSalão: ${brl(totalServicos)}\nModa praia: ${brl(totalProdutos)}\n*Total: ${brl(totalGeral)}*`
}

async function consultar_contas_pagar({ dias_alerta = 7, incluir_atrasadas = true }) {
  const hoje = new Date()
  const limite = new Date(hoje.getTime() + dias_alerta * 86400000).toISOString().slice(0, 10)
  const hojeStr = hoje.toISOString().slice(0, 10)

  let query = supabase
    .from('contas_pagar')
    .select('descricao, valor, vencimento, categoria')
    .eq('pago', false)
    .lte('vencimento', limite)
    .order('vencimento')

  if (!incluir_atrasadas) query = query.gte('vencimento', hojeStr)

  const { data } = await query
  if (!data?.length) return `Nenhuma conta vencendo nos próximos ${dias_alerta} dias.`

  const atrasadas = data.filter(c => c.vencimento < hojeStr)
  const avencer = data.filter(c => c.vencimento >= hojeStr)

  let resposta = `*Contas a pagar*\n`
  if (atrasadas.length) resposta += `\n⚠️ Em atraso (${atrasadas.length}):\n` + atrasadas.map(c => `• ${c.descricao}: ${brl(c.valor)} (venceu ${dataBR(c.vencimento)})`).join('\n')
  if (avencer.length)   resposta += `\n📅 Vencendo em ${dias_alerta} dias:\n` + avencer.map(c => `• ${c.descricao}: ${brl(c.valor)} (${dataBR(c.vencimento)})`).join('\n')

  return resposta
}

async function consultar_comissoes({ profissional_nome, competencia, incluir_pendentes = true }) {
  const mes = competencia || new Date().toISOString().slice(0, 7)

  const { data } = await supabase
    .from('v_comissoes_mes')
    .select('*')
    .eq('competencia', mes)
    .then(r => profissional_nome
      ? { ...r, data: r.data?.filter(d => d.profissional.toLowerCase().includes(profissional_nome.toLowerCase())) }
      : r
    )

  if (!data?.length) return `Nenhuma comissão registrada para ${competencia || 'este mês'}.`

  const agrupado = {}
  for (const row of data) {
    if (!agrupado[row.profissional]) agrupado[row.profissional] = { total: 0, tipos: {} }
    agrupado[row.profissional].total += row.total
    agrupado[row.profissional].tipos[row.tipo] = row.total
  }

  const linhas = Object.entries(agrupado).map(([nome, info]) => {
    const detalhes = Object.entries(info.tipos).map(([t, v]) => `${t}: ${brl(v)}`).join(' | ')
    return `• ${nome}: *${brl(info.total)}* (${detalhes})`
  })

  return `*Comissões — ${mes}*\n${linhas.join('\n')}`
}

async function consultar_estoque({ produto_nome, cor, tamanho, apenas_criticos = false }) {
  if (apenas_criticos) {
    const { data } = await supabase.from('v_estoque_critico').select('*')
    if (!data?.length) return `Nenhum produto abaixo do estoque mínimo.`
    return `*Estoque crítico:*\n${data.map(p => `• ${p.produto} ${p.cor || ''} ${p.tamanho || ''}: ${p.estoque_atual} un (mín: ${p.estoque_minimo})`).join('\n')}`
  }

  let query = supabase
    .from('produto_grade')
    .select('estoque_atual, estoque_minimo, cor, tamanho, produtos(nome)')

  if (produto_nome) query = query.ilike('produtos.nome', `%${produto_nome}%`)
  if (cor) query = query.ilike('cor', `%${cor}%`)
  if (tamanho) query = query.ilike('tamanho', `%${tamanho}%`)

  const { data } = await query
  if (!data?.length) return `Nenhum produto encontrado com esses filtros.`

  return data.map(p => `• ${p.produtos?.nome} ${p.cor || ''} ${p.tamanho || ''}: ${p.estoque_atual} un${p.estoque_atual <= p.estoque_minimo ? ' ⚠️' : ''}`).join('\n')
}

async function consultar_pacotes_cliente({ cliente_nome }) {
  const { data } = await supabase
    .from('v_pacotes_ativos')
    .select('*')
    .ilike('cliente', `%${cliente_nome}%`)

  if (!data?.length) return `${cliente_nome} não tem pacotes ativos.`
  return `*Pacotes de ${data[0].cliente}:*\n${data.map(s => `• ${s.servico}: ${s.sessoes_restantes} sessão(ões)${s.data_vencimento ? ` (vence ${dataBR(s.data_vencimento)})` : ''}`).join('\n')}`
}

async function listar_pacotes_vencendo({ dias = 30 }) {
  const limite = new Date(Date.now() + dias * 86400000).toISOString().slice(0, 10)
  const { data } = await supabase
    .from('v_pacotes_ativos')
    .select('*')
    .lte('data_vencimento', limite)
    .order('data_vencimento')

  if (!data?.length) return `Nenhum pacote vencendo nos próximos ${dias} dias.`
  return `*Pacotes vencendo em ${dias} dias:*\n${data.map(p => `• ${p.cliente} — ${p.servico}: ${p.sessoes_restantes} sessão(ões) restante(s), vence ${dataBR(p.data_vencimento)}`).join('\n')}`
}

async function resumo_dia({ data }) {
  const dia = data || new Date().toISOString().slice(0, 10)
  const [agenda, fat, fiado, estoque, contas] = await Promise.all([
    consultar_agenda({ data_inicio: dia, data_fim: dia }),
    consultar_faturamento({ data_inicio: dia, data_fim: dia }),
    consultar_fiado({}),
    consultar_estoque({ apenas_criticos: true }),
    consultar_contas_pagar({ dias_alerta: 3 })
  ])

  return `📋 *Resumo de ${dataBR(dia)}*\n\n${fat}\n\n*Agenda:*\n${agenda}\n\n${contas !== 'Nenhuma conta vencendo nos próximos 3 dias.' ? contas : ''}`
}

// ─── dispatcher ───────────────────────────────────────────

const executores = {
  consultar_agenda,
  verificar_disponibilidade,
  criar_agendamento,
  cancelar_agendamento,
  bloquear_agenda,
  consultar_cliente,
  consultar_fiado,
  registrar_pagamento_fiado,
  consultar_faturamento,
  consultar_contas_pagar,
  consultar_comissoes,
  consultar_estoque,
  consultar_pacotes_cliente,
  listar_pacotes_vencendo,
  resumo_dia
}

export async function executarTool(nome, input) {
  const fn = executores[nome]
  if (!fn) return `Tool "${nome}" não reconhecida.`
  try {
    return await fn(input)
  } catch (err) {
    console.error(`Erro na tool ${nome}:`, err)
    return `Ocorreu um erro ao executar "${nome}": ${err.message}`
  }
}
