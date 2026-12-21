-- Gamme YACK / Mitsubishi Heavy Industries : unités intérieures vendues seules.
--
-- Objectif : alimenter le menu déroulant des unités intérieures du module multi-split.
-- indoorUnitsForOutdoor() ne propose que les articles de la même marque que le groupe
-- extérieur et rangés en « Unités intérieures », « Console basse » ou « Gainable ».
-- Le catalogue YACK n'en comptait que deux, le menu était donc quasiment vide.
--
-- Les prix sont volontairement à 0 : les références viennent du catalogue constructeur
-- MHI, les tarifs seront saisis ensuite depuis le CRM.
--
-- Une unité intérieure seule n'a pas de classe énergétique, elle n'est donc jamais
-- jugée sur l'éligibilité TVA 5,5 % : c'est la combinaison vendue qui l'est.
--
-- Aucun système mono-split complet n'est modifié : la correspondance se fait sur une
-- référence exacte, et uniquement parmi les sous-catégories d'unités intérieures.
-- À coller dans Supabase → SQL Editor. Chaque ligne touchée est listée en NOTICE.

do $$
declare
  v_org uuid;
  v_brand_id uuid;
  v_brand text;
  v_cat_id uuid;
  v_cat text;
  v_sub_id uuid;
  v_sub text;
  v_row record;
  v_article_id uuid;
  v_found_ref text;
  v_key text;
  v_desc text;
  v_heading text;
  v_created int := 0;
  v_updated int := 0;
  v_indoor constant text[] := array['unites interieures', 'console basse', 'gainable'];
begin
  select a.organization_id
    into v_org
  from public.articles a
  group by a.organization_id
  order by count(*) desc
  limit 1;

  if v_org is null then
    raise exception 'Aucun catalogue article trouvé.';
  end if;

  select b.id, b.name
    into v_brand_id, v_brand
  from public.article_brands b
  where b.organization_id = v_org
    and lower(translate(b.name, 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc')) like '%yack%'
  order by (
    select count(*) from public.articles a
    where a.organization_id = v_org and a.brand_id = b.id
  ) desc, length(b.name), b.name
  limit 1;

  if v_brand_id is null then
    raise exception 'Marque YACK introuvable. Rien n''a été enregistré.';
  end if;

  select c.id, c.name
    into v_cat_id, v_cat
  from public.article_categories c
  where c.organization_id = v_org
    and lower(translate(c.name, 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc')) like 'climatis%'
  order by c.name
  limit 1;

  if v_cat_id is null then
    raise exception 'Dossier Climatisation introuvable. Rien n''a été enregistré.';
  end if;

  insert into public.article_subcategories (organization_id, category_id, name, sort_order)
  select v_org, v_cat_id, v.name, v.sort_order
  from (values
    ('Unités intérieures', 55), ('Console basse', 60), ('Gainable', 70)
  ) as v(name, sort_order)
  where not exists (
    select 1 from public.article_subcategories s
    where s.organization_id = v_org
      and s.category_id = v_cat_id
      and lower(translate(s.name, 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc'))
        = lower(translate(v.name, 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc'))
  );

  -- Unités intérieures raccordables sur les groupes extérieurs SRC mono-split
  -- et SCM multi-split. p_froid = puissance frigorifique nominale publiée.
  for v_row in
    select *
    from (values
      (10, 'Unités intérieures', 'SRK15ZS-W',  'Unité intérieure murale Premium 1,5 kW', '1,5', 1500),
      (11, 'Unités intérieures', 'SRK20ZS-W',  'Unité intérieure murale Premium 2,0 kW', '2,0', 2000),
      (12, 'Unités intérieures', 'SRK25ZS-W',  'Unité intérieure murale Premium 2,5 kW', '2,5', 2500),
      (13, 'Unités intérieures', 'SRK35ZS-W',  'Unité intérieure murale Premium 3,5 kW', '3,5', 3500),
      (14, 'Unités intérieures', 'SRK50ZS-W',  'Unité intérieure murale Premium 5,0 kW', '5,0', 5000),

      (20, 'Unités intérieures', 'SRK20ZSX-W', 'Unité intérieure murale Diamond 2,0 kW', '2,0', 2000),
      (21, 'Unités intérieures', 'SRK25ZSX-W', 'Unité intérieure murale Diamond 2,5 kW', '2,5', 2500),
      (22, 'Unités intérieures', 'SRK35ZSX-W', 'Unité intérieure murale Diamond 3,5 kW', '3,5', 3500),
      (23, 'Unités intérieures', 'SRK50ZSX-W', 'Unité intérieure murale Diamond 5,0 kW', '5,0', 5000),
      (24, 'Unités intérieures', 'SRK60ZSX-W', 'Unité intérieure murale Diamond 6,0 kW', '6,0', 6000),

      (30, 'Unités intérieures', 'SRR25ZS-W',  'Unité intérieure murale compacte 2,5 kW', '2,5', 2500),
      (31, 'Unités intérieures', 'SRR35ZS-W',  'Unité intérieure murale compacte 3,5 kW', '3,5', 3500),

      (40, 'Console basse',      'SRF25ZS-W',  'Console double flux 2,5 kW', '2,5', 2500),
      (41, 'Console basse',      'SRF35ZS-W',  'Console double flux 3,5 kW', '3,5', 3500),
      (42, 'Console basse',      'SRF50ZSX-W', 'Console double flux 5,0 kW', '5,0', 5000),

      (50, 'Unités intérieures', 'FDT40VH',    'Cassette 4 voies 900 x 900 - 4,0 kW', '4,0', 4000),
      (51, 'Unités intérieures', 'FDT50VH',    'Cassette 4 voies 900 x 900 - 5,0 kW', '5,0', 5000),
      (52, 'Unités intérieures', 'FDT60VH',    'Cassette 4 voies 900 x 900 - 5,6 kW', '5,6', 5600),
      (53, 'Unités intérieures', 'FDT71VH',    'Cassette 4 voies 900 x 900 - 7,1 kW', '7,1', 7100),
      (54, 'Unités intérieures', 'FDT100VH',   'Cassette 4 voies 900 x 900 - 10,0 kW', '10,0', 10000),

      (60, 'Unités intérieures', 'FDTC40VH',   'Cassette 4 voies 600 x 600 - 4,0 kW', '4,0', 4000),
      (61, 'Unités intérieures', 'FDTC50VH',   'Cassette 4 voies 600 x 600 - 5,0 kW', '5,0', 5000),
      (62, 'Unités intérieures', 'FDTC60VH',   'Cassette 4 voies 600 x 600 - 5,6 kW', '5,6', 5600)
    ) as t(ord, sub, reference, designation, p_froid, power_w)
    order by ord
  loop
    select s.id, s.name
      into v_sub_id, v_sub
    from public.article_subcategories s
    where s.organization_id = v_org
      and s.category_id = v_cat_id
      and lower(translate(s.name, 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc'))
        = lower(translate(v_row.sub, 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc'))
    limit 1;

    v_heading := case when v_row.sub = 'Console basse' then 'CONSOLE BASSE' else 'UNITÉ INTÉRIEURE' end;

    v_desc := v_row.designation || ' — ' || v_row.reference || E'\n\n'
      || v_heading || E'\n\n'
      || 'Marque : ' || v_brand || E'\n'
      || 'Puissance frigorifique nominale : ' || v_row.p_froid || E' kW\n'
      || 'Gaz réfrigérant : R32' || E'\n'
      || 'Couleur : Blanc' || E'\n\n'
      || 'Unité intérieure seule, à raccorder sur un groupe extérieur YACK.' || E'\n'
      || 'Le taux de TVA dépend de la combinaison vendue, pas de l''unité intérieure seule.';

    -- Correspondance sur la référence exacte, en tolérant le suffixe Wi-Fi « F ».
    -- Restreinte aux sous-catégories d'unités intérieures : aucun système
    -- mono-split complet ne peut être capturé ici.
    v_key := upper(regexp_replace(v_row.reference, '[^a-zA-Z0-9]', '', 'g'));

    select a.id, a.reference
      into v_article_id, v_found_ref
    from public.articles a
    where a.organization_id = v_org
      and lower(translate(coalesce(a.categorie, ''), 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc')) like 'climatis%'
      and lower(translate(coalesce(a.sous_categorie, ''), 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc')) = any(v_indoor)
      and upper(regexp_replace(coalesce(a.reference, ''), '[^a-zA-Z0-9]', '', 'g')) in (v_key, v_key || 'F')
    order by a.updated_at desc nulls last
    limit 1;

    if v_article_id is null then
      insert into public.articles (
        organization_id, reference, designation, description,
        categorie, sous_categorie, category_id, subcategory_id,
        marque, brand_id, prix_achat_ht, prix_vente_ht, taux_tva,
        unite, actif, power_w, source_reference, updated_at
      ) values (
        v_org, v_row.reference, v_row.designation, v_desc,
        v_cat, coalesce(v_sub, v_row.sub), v_cat_id, v_sub_id,
        v_brand, v_brand_id, 0, 0, 5.5,
        'Unité', true, v_row.power_w, 'catalogue:yack-unites-interieures', now()
      );
      v_created := v_created + 1;
      raise notice 'Créée : % — % [%]', v_row.reference, v_row.designation, v_row.sub;
    else
      update public.articles
      set designation = v_row.designation,
          description = v_desc,
          categorie = v_cat,
          sous_categorie = coalesce(v_sub, v_row.sub),
          category_id = v_cat_id,
          subcategory_id = v_sub_id,
          marque = v_brand,
          brand_id = v_brand_id,
          power_w = v_row.power_w,
          source_reference = 'catalogue:yack-unites-interieures',
          actif = true,
          updated_at = now()
      where id = v_article_id;
      v_updated := v_updated + 1;
      raise notice 'Conservée : % (déjà en base sous la référence %, prix inchangé)', v_row.reference, v_found_ref;
    end if;
  end loop;

  raise notice 'Unités intérieures YACK : % créées, % mises à jour, 23 attendues au total.', v_created, v_updated;
  raise notice 'Prix à 0 sur les créations : à compléter depuis le CRM.';
end $$;
