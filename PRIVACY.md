# Política de privacidad

## Datos que recoge la extensión

Ninguno. La extensión no envía telemetría ni guarda un registro de anuncios. Los ajustes y el estado de los directos se guardan solo en el navegador.

## Proxies

La extensión no usa ningún proxy por defecto. Si el usuario configura uno, algunas peticiones de Twitch pasan por él. Van cifradas con HTTPS, así que el proxy no puede leer ni modificar su contenido, pero sí ve la dirección IP del usuario y los dominios a los que se conecta.

El proxy que se crea con [`proxy/instalar.sh`](proxy/instalar.sh) no guarda registro de accesos.

## Consultas DNS

En los navegadores basados en Chromium, la extensión consulta a `cloudflare-dns.com` la dirección de los proxies configurados. Solo envía el nombre del proxy.
