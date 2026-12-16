# Pulso 432
El micrófono y el acelerómetro exigen HTTPS. Publica la carpeta `app/` detrás de tu proxy con TLS.

    docker run -d --name pulso432 -p 8088:80 -v "$PWD/app":/usr/share/nginx/html:ro nginx:alpine

Apunta un subdominio HTTPS a ese puerto. Ábrelo en el móvil y usa "Agregar a pantalla de inicio".
Los datos quedan solo en el navegador del móvil; exporta el CSV como respaldo.
