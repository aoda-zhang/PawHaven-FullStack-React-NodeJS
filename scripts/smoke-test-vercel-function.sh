#!/usr/bin/env bash
set -euo pipefail

function_dir="${1:-.vercel/output/functions/index.func}"
config_file="${function_dir}/.vc-config.json"

if [ ! -f "${config_file}" ]; then
  echo "::error::Vercel function config is missing: ${config_file}"
  exit 1
fi

handler="$(node -e "process.stdout.write(JSON.parse(require('node:fs').readFileSync(process.argv[1], 'utf8')).handler)" "${config_file}")"
handler_file="${function_dir}/${handler}"
if [ ! -f "${handler_file}" ]; then
  echo "::error::Vercel function handler is missing: ${handler_file}"
  exit 1
fi

log_file="$(mktemp)"
set +e
timeout --signal=TERM --kill-after=5s 20s \
  env NODE_ENV=uat PORT=3000 node "${handler_file}" >"${log_file}" 2>&1
status=$?
set -e
cat "${log_file}"

if ! grep -q "Nest application successfully started" "${log_file}"; then
  echo "::error::Gateway did not complete Nest bootstrap from ${function_dir}."
  exit 1
fi

if [ "${status}" -ne 124 ] && [ "${status}" -ne 143 ]; then
  echo "::error::Gateway smoke test exited unexpectedly with status ${status}."
  exit 1
fi
