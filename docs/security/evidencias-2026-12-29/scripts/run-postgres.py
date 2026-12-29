"""Sobe um PostgreSQL 17 novo e descartavel em 127.0.0.1, aplica as migrations com
`prisma migrate deploy`, confere diferenca com o schema e roda reaudit-postgres.ts.
Uso (na raiz, sem ser root): VAMO_REAUDIT_PG_BIN=<bin do PG17> VAMO_REAUDIT_OUTPUT=<pasta> python3 <este arquivo>
"""
import json, os, shutil, socket, subprocess, tempfile
from pathlib import Path

root = Path.cwd()
here = Path(__file__).resolve().parent
iso = root / 'docs/security/evidencias-2026-11-07/scripts/vamo-reaudit-20261106-auth-isolate.ts'
out = Path(os.environ.get('VAMO_REAUDIT_OUTPUT', '/tmp/vamo-reaudit-20261229'))
pg = Path(os.environ.get('VAMO_REAUDIT_PG_BIN', '/opt/homebrew/opt/postgresql@17/bin'))
out.mkdir(parents=True, exist_ok=True)
cluster = Path(tempfile.mkdtemp(prefix='vamo-pg-1229-', dir='/tmp'))
(cluster / 'socket').mkdir()
env = {k: os.environ[k] for k in ('PATH', 'HOME', 'TMPDIR', 'LANG') if k in os.environ}
with socket.socket() as s:
    s.bind(('127.0.0.1', 0))
    port = s.getsockname()[1]
url = f'postgresql://audit@127.0.0.1:{port}/vamo_reaudit'
env.update(DATABASE_URL=url, DIRECT_URL=url, VAMO_REAUDIT_DB_URL=url, CHECKPOINT_DISABLE='1')
summary = {'cluster': 'disposable-local-only'}
started = False

def run(args, log, cwd=root):
    return subprocess.run([str(a) for a in args], env=env, cwd=cwd, stdout=log, stderr=subprocess.STDOUT, timeout=120).returncode

def must(args, log, cwd=root):
    code = run(args, log, cwd)
    if code:
        raise RuntimeError(f'exit {code}: {Path(str(args[0])).name}')

try:
    with (out / 'postgres-setup.txt').open('w') as log:
        summary['version'] = subprocess.check_output([str(pg / 'postgres'), '--version'], text=True).strip()
        must([pg / 'initdb', '-D', cluster / 'data', '-U', 'audit', '--no-locale', '-E', 'UTF8', '-A', 'trust'], log)
        must([pg / 'pg_ctl', '-D', cluster / 'data', '-l', cluster / 'server.log', '-o', f'-h 127.0.0.1 -p {port} -k {cluster}/socket', '-w', 'start'], log)
        started = True
        psql = [pg / 'psql', '-h', '127.0.0.1', '-p', port, '-U', 'audit', '-v', 'ON_ERROR_STOP=1']
        must(psql + ['-d', 'postgres', '-c', 'CREATE DATABASE vamo_reaudit'], log)
        # Mesmos papeis e permissoes padrao que o Supabase da ao schema public.
        must(psql + ['-d', 'vamo_reaudit', '-c', 'CREATE ROLE anon; CREATE ROLE authenticated; GRANT USAGE ON SCHEMA public TO anon, authenticated; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated'], log)
        prisma = root / 'node_modules/.bin/prisma'
        must([prisma, 'migrate', 'deploy'], log, root / 'apps/backend')
        summary['migrations'] = len(list((root / 'apps/backend/prisma/migrations').glob('*/migration.sql')))
        # 0 = banco igual ao schema.prisma; 2 = diferenca.
        summary['schema_drift_exit_code'] = run([prisma, 'migrate', 'diff', '--from-url', url, '--to-schema-datamodel', 'prisma/schema.prisma', '--exit-code'], log, root / 'apps/backend')
    with (out / 'postgres-integration.jsonl').open('w') as log:
        summary['integration_exit_code'] = run([root / 'node_modules/.bin/tsx', '--import', iso, here / 'reaudit-postgres.ts'], log)
except Exception as error:
    summary['error'] = str(error)
finally:
    if started:
        summary['stopped'] = subprocess.run([str(pg / 'pg_ctl'), '-D', str(cluster / 'data'), '-m', 'fast', '-w', 'stop'], env=env, stdout=subprocess.DEVNULL, timeout=30).returncode == 0
    if not started or summary.get('stopped'):
        shutil.rmtree(cluster)
        summary['temporary_cluster_removed'] = not cluster.exists()
    (out / 'postgres-run.json').write_text(json.dumps(summary, indent=2) + '\n')
    print(json.dumps(summary))
if 'error' in summary or summary.get('integration_exit_code') != 0 or summary.get('schema_drift_exit_code') != 0:
    raise SystemExit(1)
