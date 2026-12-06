# criptico

Críptico: diez pistas crípticas nuevas cada día, en español neutro con sabor colombiano. Ayudas progresivas, puntos, rachas y ranking.

**En vivo:** https://criptico.pako.lol

## Stack

Frontend vanilla (HTML/CSS/JS) servido por nginx · API FastAPI + SQLite (`api/`) · herramientas de generación en Python (`tools/`) · léxico en `lexico/`

## Cómo correrlo

```bash
docker network create lokihub-website_lokicoin-net   # red externa que usa el compose (si no existe)
cp .env.example ia.env                               # solo lo usa el servicio "criptico-revisor"
mkdir -p data && docker compose up -d --build
```
Los contenedores no publican puertos: en producción los expone Caddy (ver el repo `lokihub-website`). Para probar en local añade un `ports:` al servicio `criptico` (nginx).

## Variables de entorno

Ver `.env.example` (solo nombres y valores de ejemplo): `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL`, `GOOGLE_CLIENT_ID`.

## Notas

La base SQLite (`data/`) no está en el repo; se crea al arrancar la API. Las claves de IA solo hacen falta para las herramientas de generación y revisión de pistas.

Proyecto personal de [@skillenox](https://github.com/skillenox), parte de [pako.lol](https://pako.lol). Sin licencia explícita por ahora: todos los derechos reservados.
