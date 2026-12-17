# Pulso 432

## Solo app (prueba)
GitHub Pages: sin cuentas ni nube.

## Con cuentas, nube y pagos
    cd server
    cp .env.example .env   # editar
    docker compose up -d --build

Publicar `127.0.0.1:8088` detrás de Nginx con HTTPS, con `proxy_set_header X-Forwarded-For $remote_addr;`.
En Wompi, configurar la URL de eventos: `https://TU_DOMINIO/api/wompi`. Probar primero en sandbox.
Estadísticas: `curl -H "X-Admin-Token: $ADMIN_TOKEN" https://TU_DOMINIO/api/research` (grupos de 10 personas o más).

Nginx: usar `server/nginx.conf.example`. Copias diarias en `server/backups/` (14 días): copiarlas cifradas fuera del servidor.

Pendiente antes de vender: verificación de correo, SMTP configurado, prueba de restauración y revisión legal de
`privacidad.html` y `terminos.html`. Las versiones de dependencias conviene fijarlas tras la primera compilación.

Referidos: `GET /api/payouts` (con `X-Admin-Token`) lista comisiones disponibles; se pagan por fuera y se marcan con `POST /api/payouts` `{"orders":[...]}`.
Modelado: `GET /api/dataset` (con `X-Admin-Token`) entrega filas numéricas seudónimas. Uso interno.

## Resultados de sorteos
`tools/recolectar.py` trae Baloto/Revancha (baloto.com) y Powerball/Mega Millions (data.ny.gov); GitHub Actions lo ejecuta a diario y actualiza `resultados.json`. En un servidor propio, prográmelo con cron. Los demás juegos se registran a mano o con `POST /api/results` (`X-Admin-Token`). Revise los términos de cada fuente antes de un uso comercial.
La jugada del día se guarda solo en el móvil y cuenta en la estadística si se creó antes de las 21:00 (Colombia).
