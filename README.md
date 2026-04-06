# Sunline Maresias — Secretária Virtual

## Configuração rápida

1. Copie `.env.example` para `.env` e preencha as variáveis
2. `npm install`
3. `npm start`

## Variáveis obrigatórias

| Variável | Descrição |
|----------|-----------|
| SUPABASE_URL | URL do projeto Supabase |
| SUPABASE_SERVICE_KEY | Chave service_role do Supabase |
| ANTHROPIC_API_KEY | Chave da API Anthropic (Claude) |
| ZAPI_INSTANCE_ID | ID da instância Z-API |
| ZAPI_TOKEN | Token da instância Z-API |
| ZAPI_CLIENT_TOKEN | Client token Z-API |
| DONA_TELEFONE | Telefone da dona (só DDD+número, sem +55) |
| PORT | Porta do servidor (padrão: 3000) |

## Estrutura

```
src/
  server.js          — servidor principal + webhook WhatsApp
  tools/
    definitions.js   — definição das 15 ferramentas da IA
    executor.js      — executa cada ferramenta no Supabase
  prompts/
    system.js        — prompt do sistema da secretária
```

## Endpoints

- `POST /webhook` — recebe mensagens do Z-API
- `GET  /health`  — verifica se o servidor está no ar
