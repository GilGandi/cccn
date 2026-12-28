-- Palavras: além das mensagens (vídeo + descrição), passa a aceitar artigos em estilo blog.
-- Só acrescenta colunas; as palavras já cadastradas continuam como "mensagem".
ALTER TABLE "Palavra" ADD COLUMN IF NOT EXISTS "tipo"      TEXT NOT NULL DEFAULT 'mensagem';
ALTER TABLE "Palavra" ADD COLUMN IF NOT EXISTS "slug"      TEXT;
ALTER TABLE "Palavra" ADD COLUMN IF NOT EXISTS "resumo"    TEXT;
ALTER TABLE "Palavra" ADD COLUMN IF NOT EXISTS "conteudo"  TEXT;
ALTER TABLE "Palavra" ADD COLUMN IF NOT EXISTS "capaUrl"   TEXT;
ALTER TABLE "Palavra" ADD COLUMN IF NOT EXISTS "categoria" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Palavra_slug_key" ON "Palavra"("slug");

-- Capas e imagens do texto dos artigos (bytes guardados no próprio banco, como em HistoriaFoto).
CREATE TABLE IF NOT EXISTS "PalavraImagem" (
  "id"        TEXT NOT NULL,
  "mime"      TEXT NOT NULL,
  "dados"     BYTEA NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PalavraImagem_pkey" PRIMARY KEY ("id")
);
