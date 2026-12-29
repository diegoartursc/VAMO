-- A tabela nasceu em 20261106120000 sem RLS. No Supabase, os papéis `anon` e
-- `authenticated` têm permissão total por padrão, então a Data API podia ler e
-- alterar as taxas de câmbio. Sem policy, só o backend (dono da tabela) acessa.
ALTER TABLE "currency_rates" ENABLE ROW LEVEL SECURITY;
