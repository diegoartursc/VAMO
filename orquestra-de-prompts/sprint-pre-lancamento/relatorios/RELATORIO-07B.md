# RELATORIO-07B — Next.js 16.4.3 → 16.5.3 (segurança)

- **Prompt:** Tarefa 07B do sprint pré-lançamento (frente própria após o 07; seção Next.js de `docs/TRIAGEM-DEPENDENCIAS-EXPO.md`)
- **Motor:** Grok Build (`Grok High` pedido; esta sessão rodou em Grok 4.6)
- **Branch:** `grok/sprint1-07b-next-seguranca`
- **Base:** `origin/grok/sprint1-07-zod4-deps` @ `6bd69ad44b79625c1d2a044e858046dc8f83b3fe` (não a integração, para herdar o `package-lock.json` do Zod 4 sem conflito)
- **Commit:** `d801fa519a6292106bc267e4ba11fb63a264145b` (`chore(site): bump Next.js from 16.4.3 to 16.5.3`)
- **Merge na `main`:** não
- **Publicação / deploy:** não
- **`npm audit fix --force`:** não executado

## O que mudou

- `apps/site/package.json`: `next` `16.4.3` → `16.5.3` (pin exato, sem `^`).
- `package-lock.json`: `node_modules/next` e SWC/env alinhados a 16.5.3; transitivas novas de `@next/safe-image-optimization@0.0.5` (plataformas) e patch de `sharp` 0.35.5 → 0.35.6 puxado pelo Next.
- React do site permanece `19.2.3`. Expo permanece SDK 54 (`expo@~54.0.31` / instalado `54.0.38`). `eslint-config-next` permanece `16.1.6`. `zod` e `stripe` intactos.
- Nenhum arquivo de UI, `next.config.ts` ou `next-env.d.ts` precisou mudar.

Fecha o aviso **moderate** de `next` (`range 16.0.0 – 16.4.4`, `fixAvailable` = `next@16.5.3`) no `npm audit --omit=dev`.

Advisories que saíram com o bump (todos no pacote `next`):

| Advisory | Resumo |
|---|---|
| [GHSA-mfr8-8qww-v76h](https://github.com/advisories/GHSA-mfr8-8qww-v76h) | Disclosure de root params quando `'use cache'` passa por `unstable_cache()` |
| [GHSA-vc7v-qv4w-wrv8](https://github.com/advisories/GHSA-vc7v-qv4w-wrv8) | Cache leak entre root params em `'use cache'` aninhado |
| [GHSA-7qx7-33qx-rqx2](https://github.com/advisories/GHSA-7qx7-33qx-rqx2) | Bypass de rejeição de SVG no image optimizer |
| [GHSA-f3mh-rxg3-f5g2](https://github.com/advisories/GHSA-f3mh-rxg3-f5g2) | Exposição de cookie HttpOnly via header interno em rotas Edge |
| [GHSA-pc58-hwjq-p385](https://github.com/advisories/GHSA-pc58-hwjq-p385) | Injeção/disclosure ao encaminhar responses fetched (self-hosted) |
| [GHSA-rhh4-g77r-r9qj](https://github.com/advisories/GHSA-rhh4-g77r-r9qj) | Cache disclosure/poisoning em `use cache` com argumentos binários |
| [GHSA-vvgp-ww4w-46vf](https://github.com/advisories/GHSA-vvgp-ww4w-46vf) | Cache poisoning de fallback shells via route params |

## Comparativo `npm audit --omit=dev`

| | Antes (`next@16.4.3`) | Depois (`next@16.5.3`) |
|---|---|---|
| Total | 24 | 23 |
| Critical | 1 | 1 |
| High | 10 | 10 |
| Moderate | 13 | 12 |
| Low | 0 | 0 |

Única entrada removida: `next`. Nenhuma entrada nova. `next` não aparece mais no audit.

Travas: **não** rodei `npm audit fix --force`; **não** atualizei React, Expo nem outras dependências diretas; **não** removi `expo-font`; **não** subi `stripe` acima de `^18`.

## Testes e builds

Instalação: `npm ci` na raiz **depois** do bump (lockfile consistente). Next instalado: **16.5.3**.

| Verificação | Resultado |
|---|---|
| `npx tsc --noEmit` em `apps/site` | ✅ 0 erros |
| `npx tsc --noEmit` em `apps/mobile` | ✅ 0 erros |
| `npm run build:site` (primeira execução) | ✅ 50 páginas, `▲ Next.js 16.5.3 (Turbopack)`, **sem** `SecurityFatalError` e **sem** o texto `Your version of Next.js is affected by a known security vulnerability` |
| `npm run build:mobile` | ✅ export web (`dist`) |
| `npm audit --omit=dev` | exit 1 (23 avisos restantes, esperado) |

O RELATORIO-06/07 registraram que o Next 16.4.3 abortava o primeiro `next build` com nudge de segurança e só passava no retry. Nesta frente o primeiro `npm run build:site` passou limpo.

## Aceite visual local (`next start` 16.5.3, porta 3034)

Site de produção local (o `.next` do `build:site`), sem backend real. Sessão e APIs de admin/criador simuladas só no navegador (Playwright + `page.route` em `localhost:3333/api`). Nenhum login real, dado pessoal, mutação ou chamada a produção.

Viewports: desktop 1440×900 e mobile 390×844.

| Superfície | Resultado |
|---|---|
| Home `/` | Renderiza; rodapé com os 4 links legais visíveis e clicáveis nos dois viewports |
| `/termos` `/privacidade` `/reembolsos` `/termos-criadores` | HTTP 200; títulos Terms of Use, Privacy Policy, Refund Policy, Creator Terms |
| `/admin/login` | Formulário "VAMO Admin" / Sign in (en-US) |
| Painel `/admin` | Overview com fixture "Lisbon Weekend (fixture)" + criador "Jordan Hale"; cards 1 / 0 / 3 / 1 / 12 / 7 |
| Dashboard do criador `/dashboard` | Overview "Alex Rivera", itinerário fixture Pending review, stats 1 / 1 / 4.8 / 82% |

Capturas desta sessão (não versionadas; só evidência local): pasta `media/07b-next-seguranca/` no Agent Store.

HTTP conferido com `curl` no `next start`: `/`, `/termos`, `/privacidade`, `/reembolsos`, `/termos-criadores`, `/admin/login` → 200. Banner do servidor: `▲ Next.js 16.5.3`.

## Arquivos alterados

- `apps/site/package.json`
- `package-lock.json`
- `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-07B.md` *(este arquivo)*

Nenhuma tela de `apps/mobile` ou `apps/site`. Nenhum outro arquivo exigido pelo upgrade.

## Pendências

- Avisos restantes do audit (Expo SDK 54, `decode-uri-component@0.2.2`, toolchain CLI / `cross-spawn` no Windows). Ver `docs/TRIAGEM-DEPENDENCIAS-EXPO.md`.
- Upgrade do Expo SDK 55+ em frente própria.
- Sem merge, sem publicar, sem `--force`.
