-- Fotos da página "Nossa História", enviadas pelo admin (bytes guardados no próprio banco).
CREATE TABLE IF NOT EXISTS "HistoriaFoto" (
  "id"        TEXT NOT NULL,
  "legenda"   TEXT,
  "ano"       TEXT,
  "mime"      TEXT NOT NULL,
  "dados"     BYTEA NOT NULL,
  "ordem"     INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "HistoriaFoto_pkey" PRIMARY KEY ("id")
);
