# Triagem de dependências (runtime vs build-only)

Data da triagem: 27/12/2026 (America/Sao_Paulo).
Base: `origin/integracao/sprint-pre-lancamento` @ `2b830272e3cc4f7a1968e1c8bd966cf78eb4c63a`.
Comando: `npm audit --omit=dev` na raiz do monorepo (exit 1 esperado enquanto restarem avisos).

Esta frente **não** corre `npm audit fix --force`, **não** faz downgrade do Expo, **não** remove `expo-font` e **não** sobe `stripe` acima de `^18`. O único bump de runtime desta branch é `zod` 3 → 4.6.7 no backend.

## Comparativo `npm audit --omit=dev`

| | Antes (Zod 3.23.8) | Depois (Zod 4.6.7) |
|---|---|---|
| Total | 25 | 24 |
| Critical | 1 | 1 |
| High | 11 | 10 |
| Moderate | 13 | 13 |
| Low | 0 | 0 |

A única entrada que saiu foi `zod` (`GHSA-mrhx-c7xc-m3w5`, high). Nenhuma entrada nova apareceu.

## Travas respeitadas

| Trava | Estado nesta frente |
|---|---|
| `npm audit fix --force` | Não executado. O `fixAvailable` do Expo aponta para **downgrade** a `expo@52.0.49` (`isSemVerMajor: true`), o que quebraria o app. |
| Downgrade do Expo | Proibido. App está em **Expo SDK 54** (`expo@~54.0.31` / instalado `54.0.38`). |
| Remover `expo-font` | Proibido. Direto: `expo-font@~14.0.12`. Também aninhado em `@expo/vector-icons` (`expo-font@55.0.4`) e em `expo`. |
| Subir `stripe` acima de `^18` | Proibido. Continua `stripe@^18.5.0` (instalado `18.5.0`). Sem aviso próprio no audit. |

## Cadeia `expo-router → query-string → decode-uri-component@0.2.2`

Árvore observada:

```
apps/mobile
└── expo-router@6.0.24
    └── query-string@7.1.3
        └── decode-uri-component@0.2.2
```

- Severidade: **high** em `decode-uri-component` (DoS por percent-encoding malformado / replacement quadrático) e em `query-string` / `expo-router` por transitividade.
- Classificação: **runtime do app do viajante** (parse de query na navegação). Não é só CLI.
- Correção isolada: **não dá**. `query-string@7.1.3` pede `decode-uri-component@^0.2.0`. Overrides / `--force` ou pin solto colidem com o contrato do `expo-router` 6 no SDK 54.
- Plano: esperar um `expo-router` do SDK 55+ que puxe `query-string >= 9.4.2` (ou `decode-uri-component >= 0.5.1`) e subir o SDK inteiro numa frente dedicada. Até lá o risco é DoS de URL maliciosa, não RCE.

## Next.js 16.4.3 (aviso do RELATORIO-06)

O RELATORIO-06 registrou que o Next.js 16.4.3 local comunicou vulnerabilidade conhecida e pediu atualização; o build passou com o aviso ainda presente e a atualização ficou para frente separada antes do Go-Live.

**Nesta frente 07 o Next.js não é atualizado.** `apps/site/package.json` e qualquer UI do site estão fora da interseção zero. Só documentar.

Árvore observada:

```
apps/site
└── next@16.4.3
apps/mobile
└── @vercel/analytics@2.0.1
    └── next@16.4.3 (deduped)
```

`npm audit --omit=dev` classifica `next` como **moderate**, range `16.0.0 – 16.4.4`. O `fixAvailable` aponta para `next@16.5.3` (sem major). Advisories agrupados nesta versão:

| Advisory | Título (resumo) |
|---|---|
| [GHSA-mfr8-8qww-v76h](https://github.com/advisories/GHSA-mfr8-8qww-v76h) | Disclosure de root params quando `'use cache'` passa por `unstable_cache()` |
| [GHSA-vc7v-qv4w-wrv8](https://github.com/advisories/GHSA-vc7v-qv4w-wrv8) | Cache leak entre root params em `'use cache'` aninhado |
| [GHSA-7qx7-33qx-rqx2](https://github.com/advisories/GHSA-7qx7-33qx-rqx2) | Bypass de rejeição de SVG no image optimizer |
| [GHSA-f3mh-rxg3-f5g2](https://github.com/advisories/GHSA-f3mh-rxg3-f5g2) | Exposição de cookie HttpOnly via header interno em rotas Edge |
| [GHSA-pc58-hwjq-p385](https://github.com/advisories/GHSA-pc58-hwjq-p385) | Injeção/disclosure ao encaminhar responses fetched (self-hosted) |
| [GHSA-rhh4-g77r-r9qj](https://github.com/advisories/GHSA-rhh4-g77r-r9qj) | Cache disclosure/poisoning em `use cache` com argumentos binários |
| [GHSA-vvgp-ww4w-46vf](https://github.com/advisories/GHSA-vvgp-ww4w-46vf) | Cache poisoning de fallback shells via route params |

Classificação: **runtime do site/admin** (`apps/site`). O código do site **não** usa `'use cache'` nem `unstable_cache()` (busca 27/12/2026 sem ocorrências). Isso reduz a superfície das GHSAs de cache, mas não zera o restante (image optimizer, Edge cookies, forwarding).

Plano (frente posterior, **não** este PR): bump pontual `next@16.4.3` → `>= 16.4.5` (audit sugere 16.5.3), com `tsc` + `npm run build:site` e aceite visual do admin. Fora do Prompt 07 e fora do Go-Live desta branch.

## Restante do audit — runtime vs build/CLI

### Runtime (viajante / site)

| Pacote | Sev. | Onde | Ação agora |
|---|---|---|---|
| `decode-uri-component@0.2.2` | high | mobile via expo-router | Aguardar SDK 55+ |
| `query-string@7.1.3` | high | mobile via expo-router | Idem |
| `expo-router@6.0.24` | high | mobile (transitivo) | Idem |
| `react-native-svg@15.12.1` → `css-select` / `css-what` / `domutils` | high/mod | mobile + `lucide-react-native` | Aguardar SDK / svg alinhado |
| `lucide-react-native` | moderate | mobile | Transitivo de svg |
| `next@16.4.3` | moderate | site (+ analytics) | Documentado; bump em frente própria |
| `postcss@8.4.49` (Expo Metro) / `8.5.23` (Next) | high | build do CSS + Next | Parte sobe com Next; parte com Expo |
| `semver` (ReDoS) | moderate | expo-router, worklets | Aguardar SDK |
| `react-native-worklets` | moderate | mobile | Aguardar SDK |

### Build / CLI / toolchain (não é o processo HTTP do backend)

| Pacote | Sev. | Cadeia | Nota |
|---|---|---|---|
| `cross-spawn` | critical | `eslint` (site) e `@expo/cli` → `@expo/spawn-async` | Instalado `7.0.6`. Advisory de injeção de comando **no Windows** ao spawnar `.bat`. Produção VAMO é Linux (Render/Vercel). Não justifica `--force`. |
| `expo` / `@expo/cli` / `@expo/metro-config` / `@expo/fingerprint` | moderate | SDK 54 | `fixAvailable` = **downgrade** para SDK 52. Recusar. |
| `minimatch` / `glob` | moderate | Expo CLI | DoS de glob. CLI. |
| `image-size@1.2.1` | high | `expo` → metro | Parser DoS em JXL/HEIF/ICNS. Bundler. |
| `tar@7.5.22` | high | `@expo/cli` | Unpack/symlink no CLI. |
| `node-forge@1.4.0` | high | `@expo/cli` (code-signing) | CLI de assinatura, não o API Express. |
| `ws` 6.x / 7.x / 8.22.0 | high | Metro, RN, Expo CLI | Dev server / bundler. |
| `terser` | moderate | toolchain | Sourcemap leak em minify. |

Backend runtime depois do Zod 4: **sem entrada própria no audit**. Express 4.22.3, multer 2.5.0, stripe 18.5.0, nodemailer 10.2.1 sem aviso nesta rodada.

## Plano para upgrade futuro do Expo SDK

1. Frente isolada (não misturar com Zod, notificações ou UI do Prompt 08).
2. Alvo: **SDK 55** (ou o primeiro SDK estável em que `expo-router` deixe `decode-uri-component@0.2.2`).
3. Subir o conjunto alinhado: `expo`, `expo-router`, `react-native`, `react-native-svg`, `expo-font` (manter o pacote; só a versão do SDK), worklets/reanimated.
4. Proibido no caminho: `npm audit fix --force`, pin solto de `decode-uri-component`, remoção de `expo-font`, bump de `stripe` para 19.
5. Aceite: `npx tsc --noEmit` nos 3 workspaces, suites mobile/shared/backend, `npm run build:mobile`, smoke das rotas de navegação que usam query string.
6. Next.js 16.4.3 **não entra** nessa frente de Expo; sobe sozinho (`16.4.5+` / `16.5.3`) com aceite do `apps/site`.

## O que esta frente 07 fez

- `apps/backend`: `zod@^4.6.7`.
- Breaking changes Zod 4: `errorMap` → `error` em `z.literal`; `error.flatten()` → `z.flattenError()`.
- Validações de e-mail, senha (min 6), URL e `acceptTerms: true` permanecem com a mesma mensagem e o mesmo rigor.
- Relatório de entrega: `orquestra-de-prompts/sprint-pre-lancamento/relatorios/RELATORIO-07.md`.
