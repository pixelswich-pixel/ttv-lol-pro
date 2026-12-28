# RMPEADDS LEGEND

Extensión para Chrome, Vivaldi y Firefox que quita la mayoría de los anuncios de los directos de Twitch.

Es un fork modificado de [TTV LOL PRO](https://github.com/younesaassila/ttv-lol-pro) 2.6.3 (commit `c658123`).

## Qué cambia frente al original

Cambios hechos el 28 de diciembre de 2026:

- Se eliminó el código que enviaba registros a `perfprod.com` y el permiso para conectarse a esa dirección.
- Se eliminó el registro local de anuncios y la consulta a Twitch que identificaba al anunciante.
- Se quitó de Firefox el permiso opcional de recogida de datos.
- Se quitaron los enlaces de donación y de Discord.
- Se quitaron los proxies de terceros que venían por defecto. Ahora se usa un proxy propio.
- La extensión tiene nombre e identificador propios, así que no se actualiza ni se mezcla con la original.

El método de bloqueo es el mismo que el del original.

## Qué no hace

No quita los banners ni los anuncios de los videos grabados.

## Proxy propio

El bloqueo funciona pasando algunas peticiones de Twitch por un proxy que esté en un país donde Twitch no pone anuncios. La extensión no trae ninguno: **sin un proxy configurado no bloquea nada**.

Para crear el tuyo hace falta un servidor con Debian 12 o 13 y una dirección IPv4 pública en uno de esos países. En el servidor, como `root`:

```sh
wget https://raw.githubusercontent.com/pixelswich-pixel/ttv-lol-pro/limpio/proxy/instalar.sh
bash instalar.sh
```

El script instala Squid en el puerto 443 y al final muestra una línea `usuario:clave@dirección:443`. Pégala en las opciones de la extensión, en "Proxy ad requests only". Si se ejecuta otra vez, cambia la clave.

El proxy pide clave, solo deja pasar conexiones HTTPS a los dominios de Twitch que usa la extensión y no guarda registro de accesos. La clave viaja sin cifrar entre el navegador y el proxy, así que no uses una que tengas en otro sitio: deja la que genera el script.

## Instalación

1. Descarga el paquete `rmpeadds-legend` de la última compilación en la pestaña Actions y descomprímelo. Dentro hay un `.zip` para cada navegador.
2. Quita cualquier otro bloqueador específico de Twitch.
3. Instala la versión de tu navegador:
   - **Chrome y Vivaldi:** descomprime el `.zip` de Chromium, abre `chrome://extensions`, activa el modo de desarrollador y usa "Cargar descomprimida".
   - **Firefox:** abre `about:debugging#/runtime/this-firefox` y usa "Cargar complemento temporal". Se pierde al cerrar Firefox, porque el paquete no está firmado por Mozilla.

## Compilar

```sh
npm ci
npm run zip:chromium
npm run zip:firefox
```

Los paquetes quedan en `releases/`.

## Créditos y licencia

- Extensión original: [Younes Aassila](https://github.com/younesaassila).

Licencia [GPL-3.0](COPYING), la misma del original.
