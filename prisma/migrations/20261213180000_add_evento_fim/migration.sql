-- Data e hora final opcionais na agenda (nullable: eventos existentes não mudam).
ALTER TABLE "Evento" ADD COLUMN IF NOT EXISTS "dataFim" TIMESTAMP(3);
ALTER TABLE "Evento" ADD COLUMN IF NOT EXISTS "horarioFim" TEXT;
