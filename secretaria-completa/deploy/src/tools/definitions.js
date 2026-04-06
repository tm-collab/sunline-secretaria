// ============================================================
//  TOOLS — funções que a secretária pode executar
//  A Claude decide qual chamar com base na mensagem da dona
// ============================================================

export const tools = [

  // ─── AGENDA ────────────────────────────────────────────────

  {
    name: "consultar_agenda",
    description: "Consulta a agenda do salão por data ou período. Use para responder 'qual minha agenda de amanhã', 'quem tem horário hoje', 'agenda da semana', etc.",
    input_schema: {
      type: "object",
      properties: {
        data_inicio: {
          type: "string",
          description: "Data inicial no formato YYYY-MM-DD"
        },
        data_fim: {
          type: "string",
          description: "Data final no formato YYYY-MM-DD. Igual a data_inicio para um único dia."
        },
        profissional_nome: {
          type: "string",
          description: "Nome parcial da profissional para filtrar. Opcional."
        }
      },
      required: ["data_inicio", "data_fim"]
    }
  },

  {
    name: "criar_agendamento",
    description: "Cria um novo agendamento na agenda. Use quando a dona pedir para marcar, agendar ou encaixar uma cliente.",
    input_schema: {
      type: "object",
      properties: {
        cliente_nome: {
          type: "string",
          description: "Nome da cliente (busca por similaridade)"
        },
        profissional_nome: {
          type: "string",
          description: "Nome da profissional"
        },
        servico_nome: {
          type: "string",
          description: "Nome do serviço a realizar"
        },
        data_hora: {
          type: "string",
          description: "Data e hora no formato YYYY-MM-DDTHH:MM"
        },
        observacoes: {
          type: "string",
          description: "Observações extras. Opcional."
        }
      },
      required: ["cliente_nome", "profissional_nome", "servico_nome", "data_hora"]
    }
  },

  {
    name: "cancelar_agendamento",
    description: "Cancela um agendamento existente.",
    input_schema: {
      type: "object",
      properties: {
        agendamento_id: {
          type: "string",
          description: "ID do agendamento. Se não souber, use cliente_nome + data_hora para buscar."
        },
        cliente_nome: {
          type: "string",
          description: "Nome da cliente para buscar o agendamento"
        },
        data_hora: {
          type: "string",
          description: "Data e hora do agendamento no formato YYYY-MM-DDTHH:MM"
        },
        motivo: {
          type: "string",
          description: "Motivo do cancelamento. Opcional."
        }
      }
    }
  },

  {
    name: "bloquear_agenda",
    description: "Bloqueia horários na agenda de uma profissional. Use para 'fecha minha agenda sexta', 'bloqueia a tarde da Ju', etc.",
    input_schema: {
      type: "object",
      properties: {
        profissional_nome: {
          type: "string",
          description: "Nome da profissional. Use 'todas' para bloquear todas."
        },
        data_inicio: {
          type: "string",
          description: "Início do bloqueio no formato YYYY-MM-DDTHH:MM"
        },
        data_fim: {
          type: "string",
          description: "Fim do bloqueio no formato YYYY-MM-DDTHH:MM"
        },
        motivo: {
          type: "string",
          description: "Motivo do bloqueio"
        }
      },
      required: ["profissional_nome", "data_inicio", "data_fim"]
    }
  },

  {
    name: "verificar_disponibilidade",
    description: "Verifica horários livres para encaixar uma cliente. Use antes de criar agendamento quando a dona perguntar 'tem espaço para...', 'consigo encaixar...', etc.",
    input_schema: {
      type: "object",
      properties: {
        profissional_nome: {
          type: "string",
          description: "Nome da profissional"
        },
        data: {
          type: "string",
          description: "Data no formato YYYY-MM-DD"
        },
        duracao_min: {
          type: "integer",
          description: "Duração do serviço em minutos"
        }
      },
      required: ["data"]
    }
  },

  // ─── CLIENTES ──────────────────────────────────────────────

  {
    name: "consultar_cliente",
    description: "Busca informações de uma cliente: ficha, histórico de serviços, compras, saldo de pacotes, fiado.",
    input_schema: {
      type: "object",
      properties: {
        nome: {
          type: "string",
          description: "Nome parcial ou completo da cliente"
        },
        incluir_historico: {
          type: "boolean",
          description: "Se deve incluir histórico de atendimentos. Default false."
        },
        incluir_pacotes: {
          type: "boolean",
          description: "Se deve incluir saldo de pacotes ativos. Default false."
        }
      },
      required: ["nome"]
    }
  },

  // ─── FIADO ─────────────────────────────────────────────────

  {
    name: "consultar_fiado",
    description: "Consulta o fiado em aberto. Pode ser de uma cliente específica ou geral (todas com fiado em aberto).",
    input_schema: {
      type: "object",
      properties: {
        cliente_nome: {
          type: "string",
          description: "Nome da cliente. Omita para ver todas com fiado em aberto."
        }
      }
    }
  },

  {
    name: "registrar_pagamento_fiado",
    description: "Registra um pagamento (parcial ou total) de fiado de uma cliente.",
    input_schema: {
      type: "object",
      properties: {
        cliente_nome: {
          type: "string",
          description: "Nome da cliente"
        },
        valor: {
          type: "number",
          description: "Valor pago"
        },
        forma: {
          type: "string",
          enum: ["dinheiro", "pix", "credito", "debito"],
          description: "Forma de pagamento"
        }
      },
      required: ["cliente_nome", "valor", "forma"]
    }
  },

  // ─── FINANCEIRO ────────────────────────────────────────────

  {
    name: "consultar_faturamento",
    description: "Consulta o faturamento do salão por período. Use para 'quanto fiz hoje', 'faturamento do mês', 'receita dessa semana', etc.",
    input_schema: {
      type: "object",
      properties: {
        data_inicio: {
          type: "string",
          description: "Data inicial no formato YYYY-MM-DD"
        },
        data_fim: {
          type: "string",
          description: "Data final no formato YYYY-MM-DD"
        },
        separar_por: {
          type: "string",
          enum: ["total", "salao", "loja", "ambos"],
          description: "Se deve separar salão e moda praia. Default 'ambos'."
        }
      },
      required: ["data_inicio", "data_fim"]
    }
  },

  {
    name: "consultar_contas_pagar",
    description: "Lista contas a pagar vencendo em breve ou em atraso.",
    input_schema: {
      type: "object",
      properties: {
        dias_alerta: {
          type: "integer",
          description: "Quantos dias à frente verificar. Default 7."
        },
        incluir_atrasadas: {
          type: "boolean",
          description: "Incluir contas já vencidas. Default true."
        }
      }
    }
  },

  // ─── COMISSÕES ─────────────────────────────────────────────

  {
    name: "consultar_comissoes",
    description: "Consulta comissões por profissional e período. Use para 'comissão da Ju esse mês', 'quanto cada uma fez', etc.",
    input_schema: {
      type: "object",
      properties: {
        profissional_nome: {
          type: "string",
          description: "Nome da profissional. Omita para ver todas."
        },
        competencia: {
          type: "string",
          description: "Mês no formato YYYY-MM. Omita para o mês atual."
        },
        incluir_pendentes: {
          type: "boolean",
          description: "Incluir comissões retidas por fiado. Default true."
        }
      }
    }
  },

  // ─── ESTOQUE ───────────────────────────────────────────────

  {
    name: "consultar_estoque",
    description: "Consulta estoque de produtos de moda praia. Use para 'tem biquíni P rosa', 'o que está acabando', etc.",
    input_schema: {
      type: "object",
      properties: {
        produto_nome: {
          type: "string",
          description: "Nome parcial do produto. Omita para ver estoque geral."
        },
        cor: {
          type: "string",
          description: "Cor específica. Opcional."
        },
        tamanho: {
          type: "string",
          description: "Tamanho (PP/P/M/G/GG). Opcional."
        },
        apenas_criticos: {
          type: "boolean",
          description: "Se true, mostra só os abaixo do mínimo. Default false."
        }
      }
    }
  },

  // ─── PACOTES ───────────────────────────────────────────────

  {
    name: "consultar_pacotes_cliente",
    description: "Consulta saldo de pacotes de uma cliente: quantas sessões restam de cada serviço.",
    input_schema: {
      type: "object",
      properties: {
        cliente_nome: {
          type: "string",
          description: "Nome da cliente"
        }
      },
      required: ["cliente_nome"]
    }
  },

  {
    name: "listar_pacotes_vencendo",
    description: "Lista pacotes de clientes prestes a vencer.",
    input_schema: {
      type: "object",
      properties: {
        dias: {
          type: "integer",
          description: "Quantos dias à frente verificar. Default 30."
        }
      }
    }
  },

  // ─── RESUMO GERAL ──────────────────────────────────────────

  {
    name: "resumo_dia",
    description: "Resumo completo do dia: agenda, faturamento, alertas. Use para 'me dá um resumo de hoje', 'como está o dia'.",
    input_schema: {
      type: "object",
      properties: {
        data: {
          type: "string",
          description: "Data no formato YYYY-MM-DD. Default hoje."
        }
      }
    }
  }

];
