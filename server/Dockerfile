FROM python:3.12-slim
WORKDIR /srv
COPY server/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server/main.py .
COPY index.html app.js cloud.js mano.js suerte.js control.js resultados.json chances.json noche.js sw.js manifest.json icon.png privacidad.html terminos.html inicio.html tendencias.html tendencias.js web/
COPY vendor web/vendor
ENV WEB_DIR=/srv/web
USER nobody
CMD ["uvicorn","main:app","--host","0.0.0.0","--port","8000","--proxy-headers","--forwarded-allow-ips","*"]
