#!/usr/bin/env bash
# Comprueba qué deja pasar el proxy.
# Uso: bash probar.sh usuario:clave@direccion:443
set -uo pipefail

PROXY=${1:?Uso: bash probar.sh usuario:clave@direccion:443}
SERVIDOR=${PROXY##*@}
USUARIO=${PROXY%%:*}
fallos=0

# comprobar <descripción> <código CONNECT esperado> <proxy> <url>
comprobar() {
  local codigo
  codigo=$(curl -s -o /dev/null --max-time 20 -w '%{http_connect}' -x "http://$3" "$4")
  if [ "$codigo" = "$2" ]; then
    echo "OK    $1 ($codigo)"
  else
    echo "FALLO $1: se esperaba $2 y respondió $codigo"
    fallos=$((fallos + 1))
  fi
}

for host in gql.twitch.tv passport.twitch.tv www.twitch.tv usher.ttvnw.net; do
  comprobar "$host con clave" 200 "$PROXY" "https://$host/"
done
comprobar "Twitch sin clave" 407 "$SERVIDOR" https://gql.twitch.tv/
comprobar "Twitch con clave falsa" 407 "$USUARIO:falsa@$SERVIDOR" https://gql.twitch.tv/
comprobar "otro sitio con clave" 403 "$PROXY" https://example.com/
comprobar "dominio que imita a Twitch" 403 "$PROXY" https://gql.twitch.tv.example.com/
comprobar "Twitch por otro puerto" 403 "$PROXY" https://gql.twitch.tv:8443/

# Sin CONNECT (HTTP normal) tampoco debe pasar.
codigo=$(curl -s -o /dev/null --max-time 20 -w '%{http_code}' -x "http://$PROXY" http://gql.twitch.tv/)
if [ "$codigo" = 403 ]; then
  echo "OK    Twitch sin cifrar ($codigo)"
else
  echo "FALLO Twitch sin cifrar: se esperaba 403 y respondió $codigo"
  fallos=$((fallos + 1))
fi

exit "$((fallos > 0))"
