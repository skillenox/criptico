"""SQLite: esquema y conexión. Un solo proceso (uvicorn --workers 1) y WAL."""
import os, sqlite3, threading

RUTA = os.environ.get("CRIPTICO_DB", "/data/criptico.db")
_local = threading.local()

ESQUEMA = """
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE COLLATE NOCASE,
  hash TEXT NOT NULL,
  creado TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '🦉',
  combo INTEGER NOT NULL DEFAULT 0,       -- pistas seguidas resueltas sin ayudas
  combo_max INTEGER NOT NULL DEFAULT 0,
  comodines INTEGER NOT NULL DEFAULT 1,   -- pistas gratis (no rompen el combo ni restan)
  escudos INTEGER NOT NULL DEFAULT 0,     -- salvan la racha si faltas un día
  racha INTEGER NOT NULL DEFAULT 0,
  racha_max INTEGER NOT NULL DEFAULT 0,
  ultimo_reto TEXT,                       -- última fecha con el reto superado
  puntos INTEGER NOT NULL DEFAULT 0,
  gimnasio TEXT NOT NULL DEFAULT '{}'     -- estado del gimnasio de indicadores (JSON)
);
CREATE TABLE IF NOT EXISTS sesiones (
  token TEXT PRIMARY KEY,                 -- sha256 del token de la cookie
  usuario INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  creada TEXT NOT NULL,
  expira TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS progreso (
  usuario INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  pista TEXT NOT NULL,
  ctx TEXT NOT NULL,                      -- dia:AAAA-MM-DD · escalera:e2-1 · meta:m2-1
  estado TEXT NOT NULL DEFAULT 'abierta', -- abierta · resuelta · revelada
  ayudas INTEGER NOT NULL DEFAULT 0,      -- niveles de ayuda vistos (incluye comodines)
  comodines INTEGER NOT NULL DEFAULT 0,   -- de esas ayudas, cuántas fueron gratis
  fallos INTEGER NOT NULL DEFAULT 0,
  puntos INTEGER NOT NULL DEFAULT 0,
  empezada TEXT NOT NULL,
  terminada TEXT,
  PRIMARY KEY (usuario, pista)
);
CREATE TABLE IF NOT EXISTS puntos (
  id INTEGER PRIMARY KEY,
  usuario INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  ts TEXT NOT NULL,
  fecha TEXT NOT NULL,                    -- día de Bogotá en que se ganaron
  puntos INTEGER NOT NULL,
  motivo TEXT NOT NULL,
  ref TEXT
);
CREATE INDEX IF NOT EXISTS puntos_fecha ON puntos(fecha);
CREATE INDEX IF NOT EXISTS puntos_usuario ON puntos(usuario);
CREATE TABLE IF NOT EXISTS retos (
  usuario INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  fecha TEXT NOT NULL,
  superado INTEGER NOT NULL DEFAULT 0,
  completo INTEGER NOT NULL DEFAULT 0,
  perfecto INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (usuario, fecha)
);
CREATE TABLE IF NOT EXISTS logros (
  usuario INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  codigo TEXT NOT NULL,
  ts TEXT NOT NULL,
  PRIMARY KEY (usuario, codigo)
);
CREATE TABLE IF NOT EXISTS habilidad (    -- Elo por tipo de pista
  usuario INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  tipo TEXT NOT NULL,
  elo REAL NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  limpias INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (usuario, tipo)
);
CREATE TABLE IF NOT EXISTS dificultad (   -- Elo de cada pista, calibrado con todos los jugadores
  pista TEXT PRIMARY KEY,
  elo REAL NOT NULL,
  n INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS repaso (       -- repetición espaciada de las pistas que costaron
  usuario INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  pista TEXT NOT NULL,
  caja INTEGER NOT NULL DEFAULT 1,
  proxima TEXT NOT NULL,
  aciertos INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (usuario, pista)
);
"""


def conectar():
    c = getattr(_local, "c", None)
    if c is None:
        os.makedirs(os.path.dirname(RUTA), exist_ok=True)
        c = sqlite3.connect(RUTA, timeout=10, isolation_level=None)
        c.row_factory = sqlite3.Row
        c.execute("PRAGMA journal_mode=WAL")
        c.execute("PRAGMA foreign_keys=ON")
        c.execute("PRAGMA busy_timeout=5000")
        _local.c = c
    return c


def iniciar():
    c = conectar()
    c.executescript(ESQUEMA)
    return c
