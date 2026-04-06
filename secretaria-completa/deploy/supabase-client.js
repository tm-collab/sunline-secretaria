// ============================================================
//  Cliente Supabase — compartilhado entre todos os módulos
//  Substitua SUPABASE_URL e SUPABASE_SERVICE_KEY pelas suas
// ============================================================

import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL     = process.env.SUPABASE_URL
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.error('ERRO: SUPABASE_URL e SUPABASE_SERVICE_KEY são obrigatórias')
  process.exit(1)
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
  auth: { persistSession: false }
})

// Teste de conexão na inicialização
supabase.from('perfis').select('count').single()
  .then(() => console.log('✓ Supabase conectado'))
  .catch(e => console.error('✗ Supabase erro:', e.message))
