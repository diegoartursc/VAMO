# Evidências da reauditoria de 29/12/2026

- `scripts/run-postgres.py`: cria um PostgreSQL novo em `127.0.0.1`, aplica as migrations, compara com o schema, roda as provas e apaga o banco. Não rodar como root.
- `scripts/reaudit-postgres.ts`: invariantes seguras (saída 0 = todas valem). Recusa qualquer banco que não seja `127.0.0.1/vamo_reaudit`; Stripe simulada, contas sintéticas, sem rede externa.
- `postgres-run.json` e `postgres-integration.jsonl`: resultado da execução.

```bash
VAMO_REAUDIT_PG_BIN=<pasta bin do PostgreSQL 17> python3 docs/security/evidencias-2026-12-29/scripts/run-postgres.py
```
