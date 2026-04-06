# Secretária Virtual — Guia de Instalação

## O que você vai precisar

| Serviço | Para quê | Custo |
|---------|----------|-------|
| Supabase | Banco de dados | Gratuito |
| Anthropic API | Cérebro da IA | ~R$ 0,05 por conversa |
| Z-API | WhatsApp | R$ 69/mês |
| Railway ou Render | Servidor na nuvem | Gratuito a R$ 25/mês |

---

## Passo 1 — Supabase (banco de dados)

1. Acesse [supabase.com](https://supabase.com) e crie uma conta
2. Crie um novo projeto (anote a senha)
3. Vá em **SQL Editor** e cole o conteúdo do arquivo `schema.sql`
4. Clique em **Run** — todas as 22 tabelas serão criadas
5. Vá em **Settings → API** e copie:
   - `Project URL` → `SUPABASE_URL`
   - `service_role` secret → `SUPABASE_SERVICE_KEY`

---

## Passo 2 — Anthropic API

1. Acesse [console.anthropic.com](https://console.anthropic.com)
2. Crie uma conta e adicione créditos (R$ 50 dura meses)
3. Vá em **API Keys** e crie uma chave
4. Copie a chave → `ANTHROPIC_API_KEY`

---

## Passo 3 — Z-API (WhatsApp)

1. Acesse [z-api.io](https://z-api.io) e crie uma conta
2. Crie uma instância
3. Escaneie o QR Code com o WhatsApp da dona do salão
4. Copie:
   - Instance ID → `ZAPI_INSTANCE_ID`
   - Token → `ZAPI_TOKEN`
   - Client Token → `ZAPI_CLIENT_TOKEN`

> **Importante**: use um número de WhatsApp dedicado ou o da dona.
> A secretária só responde para o número configurado em `DONA_TELEFONE`.

---

## Passo 4 — Deploy no Railway

1. Acesse [railway.app](https://railway.app) e conecte com GitHub
2. Crie um novo projeto → **Deploy from GitHub repo**
3. Suba este projeto para um repositório GitHub primeiro:
   ```
   git init
   git add .
   git commit -m "secretaria virtual v1"
   git remote add origin https://github.com/seu-usuario/secretaria-salao
   git push -u origin main
   ```
4. No Railway, selecione o repositório
5. Vá em **Variables** e adicione todas as variáveis do `.env.example`
6. O Railway vai fazer o deploy automaticamente
7. Copie a URL pública gerada (ex: `https://secretaria-salao.up.railway.app`)

---

## Passo 5 — Configurar Webhook no Z-API

1. No painel Z-API, vá em **Webhooks**
2. Em **On Message Received**, coloque:
   ```
   https://sua-url.up.railway.app/webhook
   ```
3. Salve

---

## Passo 6 — Testar

Mande uma mensagem no WhatsApp do número configurado:

```
qual minha agenda de amanhã?
```

A secretária deve responder em segundos.

---

## Exemplos de uso

### Agenda
```
qual minha agenda de amanhã?
tem alguém no sábado de manhã?
consigo encaixar a Ana de escova às 14h hoje com a Ju?
marca a Maria de coloração quinta às 10h com a Carol
cancela o agendamento da Bia de sexta
fecha minha agenda na segunda
```

### Financeiro
```
quanto fiz hoje?
faturamento dessa semana
faturamento de janeiro separado salão e loja
quais contas vencem essa semana?
```

### Clientes e fiado
```
quanto a Maria deve de fiado?
quem tem fiado em aberto?
registra pagamento de R$ 200 da Ana, foi no pix
quantas sessões do pacote da Carol ainda restam?
```

### Estoque
```
tem biquíni P rosa?
o que está acabando no estoque?
quantos maiôs G temos?
```

### Comissões
```
comissão da Ju esse mês
comissões de todas em janeiro
a Fernanda tem comissão retida por fiado?
```

### Resumo
```
me dá um resumo do dia
como está o dia?
```

---

## Dúvidas frequentes

**A secretária pode errar?**
Sim — como qualquer IA. Sempre confira ações importantes no sistema.

**Ela tem memória?**
Sim, dentro da mesma sessão (até 3h). Depois reinicia o contexto.

**E se eu mandar áudio?**
Por ora só texto. Áudio pode ser adicionado depois.

**Posso usar em outros WhatsApps?**
Não — a segurança limita ao número da dona. Isso é intencional.

---

## Suporte

Em caso de problemas:
1. Verifique os logs no Railway (`Deployments → View Logs`)
2. Teste o health check: `https://sua-url.up.railway.app/health`
3. Confirme que o webhook Z-API está configurado corretamente
