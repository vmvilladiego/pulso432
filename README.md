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

Pendiente antes de vender: verificación de correo, recuperación de contraseña, respaldos de la base,
términos de venta y revisión legal de `privacidad.html`.
