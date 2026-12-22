#!/usr/bin/env bash
set -euo pipefail

BASE="/home/tumaini/ElimuHost"
CONF="/home/tumaini/.config/elimuhost"
RAW="https://raw.githubusercontent.com/Loovon/elimu-host-systems/main/bridge-deploy"
STAMP="$(date +%Y%m%d%H%M%S)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

test -f "$BASE/index.php"
test -f "$CONF/school-eligibility-actions.php"
test -f "$BASE/.env"

set -a
. "$BASE/.env"
set +a
: "${ELIMUHOST_DB_HOST:?Missing DB host in .env}"
: "${ELIMUHOST_DB_NAME:?Missing DB name in .env}"
: "${ELIMUHOST_DB_USER:?Missing DB user in .env}"
: "${ELIMUHOST_DB_PASSWORD:?Missing DB password in .env}"

curl -fsSL "$RAW/php/school-eligibility-payment-actions.php" -o "$TMP/school-eligibility-payment-actions.php"
curl -fsSL "$RAW/sql/002-school-eligibility-payment-plan.sql" -o "$TMP/002-school-eligibility-payment-plan.sql"

php -l "$TMP/school-eligibility-payment-actions.php"

INDEX_BACKUP="$BASE/index.php.before-tso-payment-$STAMP"
HANDLER="$CONF/school-eligibility-payment-actions.php"
cp -a "$BASE/index.php" "$INDEX_BACKUP"
if [ -e "$HANDLER" ]; then
  cp -a "$HANDLER" "$HANDLER.before-$STAMP"
fi

MYSQL_PWD="$ELIMUHOST_DB_PASSWORD" mysql -h "$ELIMUHOST_DB_HOST" -u "$ELIMUHOST_DB_USER" "$ELIMUHOST_DB_NAME" < "$TMP/002-school-eligibility-payment-plan.sql"

install -m 600 "$TMP/school-eligibility-payment-actions.php" "$HANDLER"

python3 - "$BASE/index.php" <<'PY'
from pathlib import Path
import sys
p = Path(sys.argv[1])
s = p.read_text()
anchor = "require_once '/home/tumaini/.config/elimuhost/school-eligibility-actions.php';"
addition = "\nrequire_once '/home/tumaini/.config/elimuhost/school-eligibility-payment-actions.php';"
if s.count(anchor) != 1:
    raise SystemExit("STOP: expected school eligibility include was not unique; no entrypoint change made")
if addition.strip() not in s:
    p.write_text(s.replace(anchor, anchor + addition, 1))
    print("PASS: added TSO payment actions include")
else:
    print("PASS: TSO payment actions include already exists")
PY

php -l "$HANDLER"
php -l "$BASE/index.php"

MYSQL_PWD="$ELIMUHOST_DB_PASSWORD" mysql -N -h "$ELIMUHOST_DB_HOST" -u "$ELIMUHOST_DB_USER" "$ELIMUHOST_DB_NAME" -e "SHOW TABLES LIKE 'school_eligibility_payment_plans';"

echo "TSO payment actions installed."
echo "Index backup: $INDEX_BACKUP"
echo "IMPORTANT: Configure ELIMUHOST_TSO_FROM_EMAIL in the elimu-bridge service environment, then restart the user service if required by its unit configuration."
