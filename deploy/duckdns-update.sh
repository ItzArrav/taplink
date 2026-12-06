#!/usr/bin/env sh
# Update DuckDNS with the EC2 public address.
# Replace <YOUR_EC2_IP> and <YOUR_DUCKDNS_TOKEN> before installing.
set -eu

DOMAIN="${DUCKDNS_DOMAIN:-taplink-demo}"
TOKEN="${DUCKDNS_TOKEN:-<YOUR_DUCKDNS_TOKEN>}"
EC2_IP="${EC2_IP:-<YOUR_EC2_IP>}"

case "$TOKEN" in
  "<YOUR_DUCKDNS_TOKEN>"|"")
    echo "Set DUCKDNS_TOKEN before running this script." >&2
    exit 1
    ;;
esac

case "$EC2_IP" in
  "<YOUR_EC2_IP>"|"")
    echo "Set EC2_IP (or the EC2_IP environment variable) before running this script." >&2
    exit 1
    ;;
esac

response="$(
  curl -fsS --retry 3 --retry-delay 5 \
    "https://www.duckdns.org/update?domains=${DOMAIN}&token=${TOKEN}&ip=${EC2_IP}"
)"

if [ "$response" != "OK" ]; then
  echo "DuckDNS update failed: $response" >&2
  exit 1
fi

echo "DuckDNS updated ${DOMAIN}.duckdns.org -> ${EC2_IP}"
