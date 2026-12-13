-- Página pública de links (estilo Linktree) em /links, gerenciada no admin.
CREATE TABLE IF NOT EXISTS "LinkPagina" (
  "id"        TEXT NOT NULL,
  "titulo"    TEXT NOT NULL,
  "url"       TEXT NOT NULL,
  "icone"     TEXT,
  "ativo"     BOOLEAN NOT NULL DEFAULT true,
  "ordem"     INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LinkPagina_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "LinksPerfil" (
  "id"      TEXT NOT NULL DEFAULT 'singleton',
  "nome"    TEXT,
  "frase"   TEXT,
  "fotoUrl" TEXT,
  CONSTRAINT "LinksPerfil_pkey" PRIMARY KEY ("id")
);
