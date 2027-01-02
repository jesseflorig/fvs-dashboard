#!/usr/bin/env bash
# Encrypt HASS_TOKEN from .env.local for the cluster, as deploy/gateway-secret.yaml. Only the cluster can
# read the result, so it is safe to commit. Run it in a terminal: node1 asks for the sudo password.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
host=${SEAL_HOST:-node1}
cert=/tmp/fvs-gateway-seal.crt
output=deploy/gateway-secret.yaml

token=$(sed -n 's/^HASS_TOKEN=//p' .env.local | tail -n 1 | tr -d "\"' \r")
[[ "$token" =~ ^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$ ]] ||
    { echo "HASS_TOKEN in .env.local does not look like a Home Assistant token" >&2; exit 1; }

# The certificate is public. Only reading it from the cluster needs root.
ssh -t "$host" "sudo env KUBECONFIG=/etc/rancher/k3s/k3s.yaml kubeseal --fetch-cert \
    --controller-namespace kube-system --controller-name sealed-secrets-controller > $cert"

# The token goes over standard input, so it never appears in a command line or on a disk.
sealed=$(printf '{"apiVersion":"v1","kind":"Secret","metadata":{"name":"fvs-gateway","namespace":"fvs-dashboard"},"stringData":{"HASS_TOKEN":"%s"}}' "$token" |
    ssh "$host" "kubeseal --cert $cert --format yaml && rm -f $cert")

if [[ "$sealed" != *"kind: SealedSecret"* || "$sealed" == *"$token"* ]]; then
    echo "Sealing failed. Nothing was written." >&2
    exit 1
fi
printf '%s\n' "$sealed" > "$output"
echo "Wrote $output, which is safe to commit"
