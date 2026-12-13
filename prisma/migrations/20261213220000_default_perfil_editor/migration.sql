-- Usuários sem perfil agora não têm permissões por padrão (antes herdavam acesso de editor).
-- Quem já existe sem perfil recebe o perfil Editor para não perder o acesso que tinha.
UPDATE "User"
SET "perfilId" = 'perfil_editor'
WHERE "perfilId" IS NULL
  AND "role"::text = 'EDITOR'
  AND EXISTS (SELECT 1 FROM "Perfil" WHERE "id" = 'perfil_editor');
