#!/bin/bash
# Harden the Redis instance used for PHP sessions (GHSA-95r5-9f5x-r3vq).
#
# Redis listens on loopback only and has no password by default, so any local
# uid (including the "judge" user that runs untrusted submissions) could read
# and modify PHPREDIS_SESSION:* keys and become administrator. This script:
#   1. sets (or reuses) a password on Redis      -> requirepass
#   2. restricts Redis to the IPv4 loopback      -> bind 127.0.0.1
#   3. makes php.ini use authenticated Redis     -> session.save_path=...?auth=
#   4. keeps php.ini readable by www-data only   -> root:www-data 0640
# and restarts redis-server / php-fpm when possible. It is idempotent and can
# be re-run on existing installations to apply the mitigation.
set -e

REDIS_CONF="${REDIS_CONF:-/etc/redis/redis.conf}"
PHP_ETC="${PHP_ETC:-/etc/php}"

if [ ! -f "$REDIS_CONF" ]; then
    echo "secure-redis.sh: $REDIS_CONF not found, skip" >&2
    exit 0
fi

# 1. Reuse an existing password, otherwise generate a random hex password.
if grep -qE '^[[:space:]]*requirepass[[:space:]]+' "$REDIS_CONF"; then
    REDIS_PASS=$(awk '/^[[:space:]]*requirepass[[:space:]]+/{print $2; exit}' "$REDIS_CONF" | tr -d "\"'")
else
    REDIS_PASS=$(openssl rand -hex 16 2>/dev/null || od -An -tx1 -N16 /dev/urandom | tr -d ' \n')
    if [ -n "$(tail -c 1 "$REDIS_CONF" 2>/dev/null)" ]; then
        echo >> "$REDIS_CONF"
    fi
    printf 'requirepass %s\n' "$REDIS_PASS" >> "$REDIS_CONF"
fi

# 2. Listen on the IPv4 loopback only; the PHP handler talks to 127.0.0.1.
if grep -qE '^[[:space:]]*bind[[:space:]]+' "$REDIS_CONF"; then
    sed -i -E 's|^[[:space:]]*bind[[:space:]]+.*|bind 127.0.0.1|' "$REDIS_CONF"
else
    printf 'bind 127.0.0.1\n' >> "$REDIS_CONF"
fi

# 3. Point every php.ini at the password-protected session store.
find "$PHP_ETC" -name "php.ini" 2>/dev/null | while IFS= read -r PHP_INI; do
    if grep -qE '^[[:space:]]*session\.save_handler[[:space:]]*=' "$PHP_INI"; then
        sed -i -E 's|^[[:space:]]*session\.save_handler[[:space:]]*=.*|session.save_handler = redis|' "$PHP_INI"
    elif grep -qE '^[[:space:]]*;[[:space:]]*session\.save_handler[[:space:]]*=' "$PHP_INI"; then
        sed -i -E '0,/^[[:space:]]*;[[:space:]]*session\.save_handler[[:space:]]*=.*/s||session.save_handler = redis|' "$PHP_INI"
    else
        echo "session.save_handler = redis" >> "$PHP_INI"
    fi
    if grep -qE '^[[:space:]]*session\.save_path[[:space:]]*=' "$PHP_INI"; then
        sed -i -E "s|^[[:space:]]*session\.save_path[[:space:]]*=.*|session.save_path=\"tcp://127.0.0.1:6379?auth=$REDIS_PASS\"|" "$PHP_INI"
    elif grep -qE '^[[:space:]]*;[[:space:]]*session\.save_path[[:space:]]*=' "$PHP_INI"; then
        sed -i -E "0,/^[[:space:]]*;[[:space:]]*session\.save_path[[:space:]]*=.*/s||session.save_path=\"tcp://127.0.0.1:6379?auth=$REDIS_PASS\"|" "$PHP_INI"
    else
        echo "session.save_path=\"tcp://127.0.0.1:6379?auth=$REDIS_PASS\"" >> "$PHP_INI"
    fi
    # Keep the password away from uid "judge" while still readable by www-data.
    chown root:www-data "$PHP_INI" 2>/dev/null || true
    chmod 640 "$PHP_INI" 2>/dev/null || true
done

# 4. Best-effort restart so the new configuration takes effect.
if command -v service >/dev/null 2>&1; then
    service redis-server restart >/dev/null 2>&1 || /etc/init.d/redis-server restart >/dev/null 2>&1 || true
    for PHP_FPM in /etc/init.d/php*-fpm; do
        [ -x "$PHP_FPM" ] || continue
        service "$(basename "$PHP_FPM")" restart >/dev/null 2>&1 || true
    done
fi

echo "Redis session store hardened: requirepass enabled, bind 127.0.0.1"
