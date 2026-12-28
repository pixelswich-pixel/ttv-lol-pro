#!/usr/bin/env bash
# Instala el proxy de RMPEADDS LEGEND en un servidor con Debian 12 o 13.
# Uso, como root: bash instalar.sh
set -euo pipefail

PUERTO=443
USUARIO=rmpeadds
CONF=/etc/squid/squid.conf
CLAVES=/etc/squid/claves

if [ "$(id -u)" -ne 0 ]; then
  echo "Ejecuta este script como root." >&2
  exit 1
fi

. /etc/os-release
if [ "${ID:-}" != debian ]; then
  echo "Este script es para Debian y este sistema es ${PRETTY_NAME:-desconocido}." >&2
  exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y squid openssl iproute2

# Si otro programa ya usa el puerto, no se toca nada.
if ss -Hltnp "sport = :$PUERTO" | grep -v '"squid"' | grep -q .; then
  echo "Otro programa ya usa el puerto $PUERTO:" >&2
  ss -Hltnp "sport = :$PUERTO" >&2
  exit 1
fi

# Clave nueva en cada ejecución. Solo se guarda su resumen (SHA-512 crypt).
CLAVE=$(openssl rand -hex 16)
RESUMEN=$(printf '%s\n' "$CLAVE" | openssl passwd -6 -stdin)
install -o root -g proxy -m 640 /dev/null "$CLAVES"
printf '%s:%s\n' "$USUARIO" "$RESUMEN" >"$CLAVES"

if [ ! -e "$CONF.original" ]; then
  cp -p "$CONF" "$CONF.original"
fi

cat >"$CONF" <<EOF
# RMPEADDS LEGEND: solo HTTPS, solo Twitch y solo con clave.
http_port $PUERTO
visible_hostname proxy

auth_param basic program /usr/lib/squid/basic_ncsa_auth $CLAVES
auth_param basic children 2 startup=1 idle=1
auth_param basic realm proxy
auth_param basic credentialsttl 2 hours

acl tunel method CONNECT
acl https port 443
acl con_clave proxy_auth REQUIRED
acl twitch dstdomain gql.twitch.tv
acl twitch dstdomain passport.twitch.tv
acl twitch dstdomain www.twitch.tv
acl twitch dstdomain m.twitch.tv
acl twitch dstdomain usher.ttvnw.net
acl twitch dstdomain .hls.ttvnw.net
acl twitch dstdomain .playlist.ttvnw.net
acl twitch dstdomain .playlist.live-video.net

http_access deny !tunel
http_access deny !https
http_access deny !twitch
http_access deny !con_clave
http_access allow con_clave
http_access deny all

cache deny all
access_log none
shutdown_lifetime 3 seconds
EOF

# Solo IPv4: así todas las peticiones a Twitch salen con la misma dirección.
mkdir -p /etc/systemd/system/squid.service.d
cat >/etc/systemd/system/squid.service.d/rmpeadds.conf <<EOF
[Service]
RestrictAddressFamilies=AF_INET AF_UNIX AF_NETLINK
EOF

squid -k parse -f "$CONF" >/dev/null 2>&1 || {
  echo "La configuración de Squid no es válida:" >&2
  squid -k parse -f "$CONF" >&2 || true
  exit 1
}

systemctl daemon-reload
systemctl enable squid
systemctl restart squid

for _ in $(seq 1 20); do
  if ss -Hltn "sport = :$PUERTO" | grep -q .; then
    break
  fi
  sleep 1
done
if ! ss -Hltn "sport = :$PUERTO" | grep -q .; then
  echo "Squid no quedó escuchando en el puerto $PUERTO:" >&2
  journalctl -u squid --no-pager -n 30 >&2 || true
  exit 1
fi

IP=$(ip -4 route get 1.1.1.1 | sed -n 's/.* src \([0-9.]*\).*/\1/p')

echo
echo "Proxy listo. Pega esta línea en las opciones de la extensión:"
echo
echo "$USUARIO:$CLAVE@$IP:$PUERTO"
echo
echo "Si $IP no es la dirección pública del servidor, cámbiala por la que muestra tu proveedor."
