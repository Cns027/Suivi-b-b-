#!/usr/bin/env bash
# Teste la migration des sauvegardes sur une base PostgreSQL locale et temporaire (jamais la vraie base).
cd "$(dirname "$0")/../.." || exit 1
B=$(ls -d /usr/lib/postgresql/*/bin | tail -1); D=$(mktemp -d /tmp/nubi-pg.XXXX); chown postgres "$D"
run() { su postgres -c "$*"; }
run "$B/initdb -D $D/d -A trust >/dev/null && $B/pg_ctl -D $D/d -o '-p 5499 -k $D -c listen_addresses=' -l $D/log -w start >/dev/null"
cat tests/base/schema.sql supabase/migrations/20261224120000_sauvegardes.sql tests/base/sauvegardes.sql | run "psql -h $D -p 5499 -v ON_ERROR_STOP=1 -q -At"; r=$?
run "$B/pg_ctl -D $D/d -m immediate stop >/dev/null"; rm -rf "$D"
[ $r = 0 ] && echo "errors []" || echo "errors [ÉCHEC]"; exit $r
