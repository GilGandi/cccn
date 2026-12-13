-- Nova permissão "links": perfis existentes começam com ela ligada, para ninguém perder acesso.
UPDATE "Perfil"
SET "permissoes" = regexp_replace("permissoes", '\}\s*$', ',"links":true}')
WHERE "permissoes" ~ '^\s*\{.*[^{\s]\s*\}\s*$'
  AND "permissoes" NOT LIKE '%"links"%';

UPDATE "Perfil"
SET "permissoes" = '{"links":true}'
WHERE "permissoes" ~ '^\s*\{\s*\}\s*$';
