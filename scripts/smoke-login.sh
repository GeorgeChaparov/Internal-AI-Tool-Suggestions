#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:8080}"
USERS="ivan@admin.local elena@frontend.local petar@backend.local"

for email in $USERS; do
  jar="$(mktemp)"

  curl -sf -c "$jar" -H "Referer: $BASE_URL/" -H 'Accept: application/json' "$BASE_URL/sanctum/csrf-cookie" >/dev/null
  xsrf="$(awk '$6 == "XSRF-TOKEN" { print $7 }' "$jar")"
  xsrf="$(printf '%b' "${xsrf//%/\\x}")"

  curl -sf -b "$jar" -c "$jar" \
    -H "Referer: $BASE_URL/" \
    -H 'Accept: application/json' \
    -H "X-XSRF-TOKEN: $xsrf" \
    -H 'Content-Type: application/json' \
    -d "{\"email\":\"$email\",\"password\":\"password\"}" \
    "$BASE_URL/api/login" >/dev/null

  xsrf="$(awk '$6 == "XSRF-TOKEN" { print $7 }' "$jar")"
  xsrf="$(printf '%b' "${xsrf//%/\\x}")"

  curl -sf -b "$jar" -H "Referer: $BASE_URL/" -H 'Accept: application/json' "$BASE_URL/api/user" \
    | grep -q "\"email\":\"$email\""

  curl -sf -b "$jar" -c "$jar" -X POST \
    -H "Referer: $BASE_URL/" \
    -H 'Accept: application/json' \
    -H "X-XSRF-TOKEN: $xsrf" \
    "$BASE_URL/api/logout" >/dev/null

  status="$(curl -s -o /dev/null -w '%{http_code}' -b "$jar" -H "Referer: $BASE_URL/" -H 'Accept: application/json' "$BASE_URL/api/user")"
  if [ "$status" != "401" ]; then
    echo "FAIL: $email - expected 401 after logout, got $status" >&2
    rm -f "$jar"
    exit 1
  fi

  rm -f "$jar"
  echo "OK: $email"
done

echo "smoke-login: all users passed"