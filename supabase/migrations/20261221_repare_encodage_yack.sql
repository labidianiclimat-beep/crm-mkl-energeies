-- Réparation d'encodage sur la gamme YACK Climatisation.
--
-- La migration 20261221_yack_clim_tva_55.sql a été collée dans l'éditeur SQL via un
-- presse-papier qui a relu le fichier UTF-8 comme du Mac Roman. Les caractères
-- accentués ont donc été écrits en base sous leur forme doublement encodée :
-- « é » stocké « √© », « à » stocké « √† », « ° » stocké « ¬∞ », « — » stocké « ‚Äî ».
-- Le PDF de devis ne fait que restituer ce texte, d'où l'affichage illisible.
--
-- Ce script remet les séquences dans le bon sens, sur les articles, les groupes
-- commerciaux et la sous-catégorie créée en double.
--
-- Correspondances : octet UTF-8 C3 -> « √ », C2 -> « ¬ », E2 80 -> « ‚Ä »,
-- puis le second octet lu dans la table Mac Roman.

create or replace function pg_temp.unmoji(txt text) returns text
language sql immutable
set search_path = pg_catalog, pg_temp
as $fn$
  select replace(replace(replace(replace(replace(replace(replace(replace(
         replace(replace(replace(replace(replace(replace(replace(replace(
         replace(replace(replace(replace(replace(replace(replace(replace(
         replace(replace(replace(
           coalesce($1, ''),
           '‚Äî', '—'), '‚Äì', '–'), '‚Äô', '’'), '‚Äú', '“'), '‚Äù', '”'),
           '‚Ä¶', '…'), '‚Ç¨', '€'),
           '¬∞', '°'), '¬´', '«'), '¬ª', '»'), '¬†', ' '),
           '√©', 'é'), '√®', 'è'), '√™', 'ê'), '√´', 'ë'),
           '√†', 'à'), '√¢', 'â'), '√§', 'ä'), '√ß', 'ç'),
           '√Æ', 'î'), '√Ø', 'ï'), '√¥', 'ô'), '√∂', 'ö'),
           '√π', 'ù'), '√ª', 'û'), '√º', 'ü'), '√ó', '×');
$fn$;

do $$
declare
  v_articles int := 0;
  v_bundles int := 0;
  v_moved int := 0;
  v_row record;
  v_clean_id uuid;
begin
  update public.articles a
  set designation = pg_temp.unmoji(a.designation),
      description = pg_temp.unmoji(a.description),
      categorie = pg_temp.unmoji(a.categorie),
      sous_categorie = pg_temp.unmoji(a.sous_categorie),
      marque = pg_temp.unmoji(a.marque),
      unite = pg_temp.unmoji(a.unite),
      updated_at = now()
  where coalesce(a.designation, '') || coalesce(a.description, '')
        || coalesce(a.categorie, '') || coalesce(a.sous_categorie, '')
        || coalesce(a.marque, '') || coalesce(a.unite, '') ~ '[√¬‚]';
  get diagnostics v_articles = row_count;

  update public.article_bundles b
  set name = pg_temp.unmoji(b.name),
      category = pg_temp.unmoji(b.category),
      subcategory = pg_temp.unmoji(b.subcategory),
      brand = pg_temp.unmoji(b.brand),
      family = pg_temp.unmoji(b.family),
      items = pg_temp.unmoji(b.items::text)::jsonb,
      updated_at = now()
  where coalesce(b.name, '') || coalesce(b.category, '') || coalesce(b.subcategory, '')
        || coalesce(b.brand, '') || coalesce(b.family, '') || coalesce(b.items::text, '') ~ '[√¬‚]';
  get diagnostics v_bundles = row_count;

  -- Sous-catégories créées en double sous leur forme corrompue : on rebranche les
  -- articles sur la version propre puis on supprime le doublon.
  for v_row in
    select s.id, s.name, s.organization_id, s.category_id
    from public.article_subcategories s
    where s.name ~ '[√¬‚]'
  loop
    select s2.id into v_clean_id
    from public.article_subcategories s2
    where s2.organization_id = v_row.organization_id
      and s2.category_id = v_row.category_id
      and s2.id <> v_row.id
      and s2.name = pg_temp.unmoji(v_row.name)
    limit 1;

    if v_clean_id is null then
      update public.article_subcategories
      set name = pg_temp.unmoji(v_row.name)
      where id = v_row.id;
      raise notice 'Sous-catégorie renommée : % -> %', v_row.name, pg_temp.unmoji(v_row.name);
    else
      update public.articles set subcategory_id = v_clean_id where subcategory_id = v_row.id;
      delete from public.article_subcategories where id = v_row.id;
      v_moved := v_moved + 1;
      raise notice 'Sous-catégorie en double supprimée : %', v_row.name;
    end if;
  end loop;

  raise notice 'Encodage réparé : % articles, % groupes, % sous-catégories fusionnées.',
    v_articles, v_bundles, v_moved;
end $$;

drop function if exists pg_temp.unmoji(text);
