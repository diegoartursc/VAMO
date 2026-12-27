# RELATORIO-07 — Migrar Zod 3 → 4 e triar dependências Expo

- **Prompt:** `07 - [APOS 01-03] Grok Build (Grok High) - Migrar Zod 3 para 4 e triar deps Expo.md`
- **Motor:** Grok Build (`Grok High` pedido; esta sessão rodou em Grok 4.6)
- **Branch:** `grok/sprint1-07-zod4-deps`
- **Base:** `origin/integracao/sprint-pre-lancamento` @ `2b830272e3cc4f7a1968e1c8bd966cf78eb4c63a` (confirmado no remoto após `git fetch origin --prune`; contém RELATORIO-01…06)
- **Commit:** `0cd8bd9d248eb5d62fce71d41a88dea02e55ce8b` (`feat(backend): migrate Zod 3 to 4.6.7 and triage Expo deps`)
- **Merge na `main`:** não
- **Publicação / deploy:** não
- **Upgrade do Next.js:** não (só documentado)

## Trava de dependência

Confirmado no disco, na base `2b83027`:

- `relatorios/RELATORIO-01.md` … `RELATORIO-06.md` presentes
- Commits de 01–06 já na integração (Onda 1)

## Zod 3 → 4

- `apps/backend/package.json`: `zod` `^3.23.8` → `^4.6.7` (instalado **4.6.7**).
- `packages/shared` não declara `zod`; nenhum arquivo shared importa `zod`.
- Breaking changes adaptadas, rigor das validações mantido (tipo, tamanho, limites, mensagens):

| Antes (Zod 3) | Depois (Zod 4) |
|---|---|
| `z.literal(true, { errorMap: () => ({ message }) })` | `z.literal(true, { error: message })` |
| `error.flatten().fieldErrors` | `z.flattenError(error).fieldErrors` |

Arquivos: `apps/backend/src/routes/traveler-auth.ts` (register, login, reset-password, patch.me) e `apps/backend/src/routes/packages.ts` (create/update — passou a importar `z` só para `flattenError`).

`z.string().email(...)`, `z.string().min(6, ...)`, `z.string().url()` e `z.record` de um argumento **não** precisaram de mudança. Sanity check local: `flattenError` devolve as mesmas `fieldErrors` (`acceptTerms`, `email`, `password`).

Fecha o aviso **high** `GHSA-mrhx-c7xc-m3w5` no `npm audit --omit=dev`.

## Comparativo `npm audit --omit=dev`

| | Antes (Zod 3) | Depois (Zod 4.6.7) |
|---|---|---|
| Total | 25 | 24 |
| Critical | 1 | 1 |
| High | 11 | 10 |
| Moderate | 13 | 13 |

Única entrada removida: `zod`. Nenhuma entrada nova.

Travas: **não** rodei `npm audit fix --force`; **não** rebaixei o Expo; **não** removi `expo-font`; **não** subi `stripe` acima de `^18` (continua `18.5.0`).

Triagem completa (cadeia `expo-router → query-string → decode-uri-component@0.2.2`, Next.js 16.4.3 do RELATORIO-06, runtime vs CLI, plano de SDK 55+): `docs/TRIAGEM-DEPENDENCIAS-EXPO.md`.

## Next.js 16.4.3 (só documentar)

O primeiro `npm run build:site` compilou 50 páginas e depois o Next 16.4.3 abortou com `SecurityFatalError` pedindo upgrade. Retry do mesmo comando (como o próprio Next indica) passou com o aviso ainda presente:

`Your version of Next.js is affected by a known security vulnerability. This command is continuing after the upgrade reminder.`

Nenhum `next upgrade` / bump de `apps/site/package.json`. Advisories e plano de frente posterior estão na triagem (`GHSA-mfr8-8qww-v76h` e correlatas; `fixAvailable` = `next@16.5.3`).

## Testes e builds

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` em `apps/backend` | ✅ 0 erros (após `npx prisma generate`) |
| `npx tsc --noEmit` em `apps/site` | ✅ 0 erros |
| `npx tsc --noEmit` em `apps/mobile` | ✅ 0 erros |
| `packages/shared` (`npx tsx --test $(find packages/shared -name '*.test.ts')`) | ✅ 55/55 |
| `apps/backend` (`npx tsx --import ./src/test/setup.ts --test $(find src -name '*.test.ts')`) | ✅ 201/201 |
| `apps/mobile` (`npx tsx --test $(find src app -name '*.test.ts' -o -name '*.test.tsx')`) | ✅ 233/233 |
| `npm run build:mobile` | ✅ export web (`dist`) |
| `npm run build:site` | ✅ 50 páginas após retry do nudge de segurança |
| `npm audit --omit=dev` | exit 1 (24 avisos restantes, esperado) |

## Arquivos alterados

- `apps/backend/package.json`
- `package-lock.json`
- `apps/backend/src/routes/traveler-auth.ts`
- `apps/backend/src/routes/packages.ts`
- `docs/TRIAGEM-DEPENDENCIAS-EXPO.md` *(novo)*
- `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-07.md` *(este arquivo)*

Nenhuma tela de `apps/mobile` ou `apps/site`.

## Correção após auditoria

Defeito no Zod 4: `.partial()` sobre campos com `.default()` preenche ausentes. `UpdatePackageSchema.parse({ title: 'Novo' })` devolvia também `status: 'ACTIVE'`, `featured: false`, listas vazias etc. No Zod 3 devolvia só `title`. Nenhuma rota usa esses Update schemas hoje; uma edição futura sobrescreveria dados.

Correção (HEAD da branch era `6bd69ad` após `git fetch origin --prune`; commit da correção: `0d259e3c2a8b22ef312982f7efa587ec55ed94fd`):

- `PackageBaseSchema` / `ItineraryBaseSchema`: mesmas validações, **sem** `.default()` nos campos de primeiro nível.
- `Create*Schema` = base + os mesmos defaults, limites e mensagens de antes.
- `Update*Schema` = `base.partial()`.
- Defaults internos de `estimatedSpending` (`currency`, `breakdown: []`) permanecem no objeto aninhado.
- Tipos exportados (`CreatePackageInput`, `UpdatePackageInput`, `CreateItineraryInput`, `UpdateItineraryInput`) preservados via `z.infer`; sem `any` nem cast novos.
- Teste: `apps/backend/src/schemas/update-schemas.test.ts` — Update `{}` → `{}`; um campo → só esse campo; valor inválido recusado; Create aplica todos os defaults; `estimatedSpending` parcial ainda recebe defaults internos.

Limite respeitado: só os dois schemas, o teste novo e este relatório. Rotas e dependências intactas.

| Verificação (após correção) | Resultado |
|---|---|
| `npx tsc --noEmit` em `apps/backend` | ✅ 0 erros |
| `npx tsc --noEmit` em `apps/site` | ✅ 0 erros |
| `npx tsc --noEmit` em `apps/mobile` | ✅ 0 erros |
| Suite backend (`--import ./src/test/setup.ts`) | ✅ 210/210 (201 anteriores + 9 do teste novo) |

## Pendências

- Avisos restantes do audit (Expo SDK 54, `decode-uri-component@0.2.2`, Next 16.4.3, toolchain CLI). Ver triagem.
- Upgrade do Next.js (`>= 16.4.5` / 16.5.3) em frente própria, **antes do Go-Live**, com aceite do `apps/site`.
- Upgrade do Expo SDK 55+ em frente própria para sair de `decode-uri-component@0.2.2`.
- Sem merge, sem publicar, sem `--force`.
