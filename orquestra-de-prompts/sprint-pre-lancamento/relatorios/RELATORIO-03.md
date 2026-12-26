# RELATORIO-03 — Orçamento de memória de upload (R-10), limpeza de `private_documents` e semver Multer

- **Prompt:** `03 - Grok Build (Grok High) - Orcamento memoria upload R-10 e limpeza private-docs.md`
- **Motor:** Grok Build (`Grok High` pedido; esta sessão rodou em Grok 4.7)
- **Branch:** `grok/sprint1-03-uploads-docs`
- **Base:** `origin/integracao/sprint-pre-lancamento` @ `01c07e4`
- **Commit:** `12189a0c5d84f00c91df58aba976bbd305d20170` (inclui correções do Bugbot sobre o stream e a revarredura de órfãos)
- **Merge na `main`:** não
- **Publicação / deploy:** não
- **`--apply` contra produção:** não executado

## O que foi feito

### R-10 — bytes em voo no Render Starter (512 MB)

Em `apps/backend/src/lib/uploadGuard.ts`:

- Novo teto global `UPLOAD_MAX_INFLIGHT_BYTES`, default `128 * 1024 * 1024` (128 MiB).
- `UPLOAD_MAX_CONCURRENT` default caiu de `12` para `4`.
- A vaga (contador global, por usuário e bytes em voo) é liberada de forma idempotente em `finish`, `close`, `aborted`, `error` do request/response, timeout e exceção síncrona de `next()`.
- Pedido sozinho maior que o orçamento → `413`. Soma em voo estourando o teto → `429` com `Retry-After: 5`.

Retenção de RAM:

- `uploads.ts`: o modo cloud envia o temporário em **stream** (`uploadFileToCloud`); o temporário continua sendo apagado no `finally`.
- `storage.ts`: `uploadFileToCloud` lê o disco em stream; `uploadBufferToCloud` permanece para os outros chamadores (perfil, migração). O stream ganha listener de `error` antes de `ensureBucket`, para falha de leitura não derrubar o processo.
- `private-docs.ts` e `traveler-trip-center.ts`: `memoryStorage` trocado por `diskStorage`. A assinatura lê só os primeiros 16 bytes; o conteúdo entra no Postgres numa leitura única; o temporário some no `finally`.

### Limpeza de órfãos

Novo `apps/backend/scripts/cleanup-orphan-private-docs.ts`:

- Dry-run por padrão; `--apply` explícito; `--older-than-hours` default `24`.
- Referências: `travelProofUrl`, `receiptUrl`, `cost.proofFiles[].url` (via `mapDocRefs` / `docIdFromRef`), nos JSONs do roteiro, accommodations, transports, snapshots de venda e personalizações do comprador.
- `--apply` recusa URL com `supabase.co` / `pooler.supabase.com`.
- Imediatamente antes do `deleteMany`, o script revarre as referências e só apaga o que continua órfão.

### Semver

`phase4-uploads.test.ts` exige `multer >= 2.5.0` e `express >= 4.22.3` (instalados: 2.5.0 e 4.22.3).

## Cálculo do novo teto de RAM vs 512 MB

Valores default, **antes de medir** o processo real:

| Recorte | Antes | Depois |
| :--- | :--- | :--- |
| Uploads simultâneos | 12 | 4 |
| Bytes de pedido em voo | sem teto próprio | 128 MiB |
| Cloud público | lia o arquivo inteiro (`readFile`) | stream do temporário |
| Docs privados / Trip Center | `memoryStorage` (15 / 50 MiB) | disco + uma leitura para o Postgres |

Pior caso admitido pelo guarda: **128 MiB** de `Content-Length` simultâneos.

Picos adicionais ainda possíveis, já limitados por esse teto:

- Cloud público: buffers de stream, não o arquivo inteiro.
- Comprovante privado (máx. 15 MiB): até ~2 cópias (leitura + Prisma) × pedidos em voo. Com 128 MiB de pedidos, o teto de corpos já impede 12 × 15 MiB.
- Trip Center (máx. 50 MiB): no máximo dois pedidos de 50 MiB cabem em 128 MiB; cada um ainda materializa o buffer para gravar `Bytes` no Postgres (~100 MiB de corpos + ~100 MiB de conteúdo).

128 MiB de corpos + ~100–150 MiB de buffers de persistência + processo Node/Prisma fica **abaixo de 512 MB** com folga para o restante da API. O default antigo (12 × 100 MiB = 1 200 MiB no cloud, 12 × 50 MiB = 600 MiB no Trip Center) não fechava.

Um único arquivo de 100 MiB ainda cabe no orçamento de 128 MiB. Um pedido múltiplo de 210 MiB (`UPLOAD_MAX_REQUEST_BYTES`) **não cabe** no default de 128 MiB e passa a ser recusado até alguém subir `UPLOAD_MAX_INFLIGHT_BYTES`.

Não houve medição de pico de RSS nesta sessão (ambiente de teste, sem carga de 100 MiB).

## Arquivos alterados

- `apps/backend/src/lib/uploadGuard.ts`
- `apps/backend/src/routes/uploads.ts`
- `apps/backend/src/routes/private-docs.ts`
- `apps/backend/src/routes/traveler-trip-center.ts`
- `apps/backend/src/lib/storage.ts`
- `apps/backend/scripts/cleanup-orphan-private-docs.ts` *(novo)*
- `apps/backend/src/security/phase2-private-docs.test.ts`
- `apps/backend/src/security/phase4-uploads.test.ts`
- `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-03.md`

`lib/privateDocs.ts` foi só lido, para reaproveitar o mapeamento de referências.

## Testes

Durante a edição:

```
cd apps/backend && npx tsx --import ./src/test/setup.ts --test src/security/phase4-uploads.test.ts src/security/phase2-private-docs.test.ts
```

Resultado: **20/20 passou**. Inclui R-05, R-08, estouro/liberação de `UPLOAD_MAX_INFLIGHT_BYTES`, recusa de pedido maior que o orçamento, detecção de órfão e semver.

No final, uma vez:

```
cd apps/backend && npx tsc --noEmit
cd apps/backend && npx tsx --import ./src/test/setup.ts --test $(find src -name '*.test.ts')
```

- `tsc --noEmit`: verde (depois de `prisma generate` neste ambiente).
- Suíte completa do backend: **182/182 passou**, inclusive R-13 em `phase7-legacy-files.test.ts`.

O log `ERR_HTTP_HEADERS_SENT` do timeout de upload (já citado na verificação de 07/11) deixou de aparecer: `sendUploadError` agora sai se a resposta já foi enviada.

## Pendências

- Medir RSS no Render Starter (ou container de 512 MB) com uploads reais; esta entrega fecha o orçamento no código, não substitui a medição.
- `UPLOAD_MAX_REQUEST_BYTES` default (210 MiB) ficou acima do orçamento default (128 MiB). Upload múltiplo grande precisa de env maior ou de pedidos menores.
- Avatar/capa em `traveler-auth.ts` ainda usa `memoryStorage` no modo cloud; arquivo fora da interseção deste prompt.
- Rodar o script de órfãos só em dry-run contra um banco isolado; **nunca** `--apply` em produção.
- Sem merge na `main` e sem publicação, conforme o pedido.
