-- Gamme YACK / Mitsubishi Heavy Industries, catégorie Climatisation.
-- Garde actifs les seuls systèmes éligibles à la TVA 5,5 % (arrêté du 13 juillet 2026,
-- article 278-0 bis A du CGI) et désactive les autres.
--
-- Seuils retenus : mono-split complet ≥ A++ en froid ET en chaud ; multi-split ≥ A+.
-- Sources : catalogue MHI air/air édition 2025, fiches produits MHI, Eurovent Certita.
--
-- Ne touche pas aux unités intérieures seules, consoles seules, gainables seuls,
-- fournitures et installations : sans groupe extérieur, ils n'ont pas de classe
-- énergétique et ne peuvent donc pas être jugés éligibles ou non.
--
-- Les prix d'achat et de vente existants sont conservés. Les nouveaux articles sont à 0.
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
  v_touched uuid[] := '{}';
  v_desc text;
  v_created int := 0;
  v_updated int := 0;
  v_off int := 0;
  v_bundles int := 0;
  v_protected constant text[] := array[
    'unites interieures', 'unite interieure', 'console basse', 'console',
    'gainable', 'fourniture', 'fournitures', 'installation', 'pose'
  ];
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
    insert into public.article_brands (organization_id, name, actif)
    values (v_org, 'YACK', true)
    returning id, name into v_brand_id, v_brand;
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
    ('Mono-split', 10), ('Bi-split', 20), ('Tri-split', 30),
    ('Quadri-split', 40), ('5 unités', 50)
  ) as v(name, sort_order)
  where not exists (
    select 1 from public.article_subcategories s
    where s.organization_id = v_org
      and s.category_id = v_cat_id
      and lower(translate(s.name, 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc'))
        = lower(translate(v.name, 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc'))
  );

  -- Systèmes éligibles. mkey / mkey2 retrouvent un article déjà en base quelle que
  -- soit sa façon d'écrire la référence ; anti écarte les homonymes (ZS contre ZSX).
  -- pdesign = puissance de design froid / chaud à -10 °C, telle que publiée.
  for v_row in
    select *
    from (values
      (10, 'Mono-split', 'SRK20ZSX-WF', 'Mural Diamond 2,0 kW', 'SRK20ZSX', null, null, 'SRK20ZSX-WF', 'SRC20ZSX-W', 2000, '2,0', '2,00 / 2,80', 'A+++ / A+++', '10,00', '5,20'),
      (11, 'Mono-split', 'SRK25ZSX-WF', 'Mural Diamond 2,5 kW', 'SRK25ZSX', null, null, 'SRK25ZSX-WF', 'SRC25ZSX-W', 2500, '2,5', '2,50 / 3,00', 'A+++ / A+++', '10,30', '5,20'),
      (12, 'Mono-split', 'SRK35ZSX-WF', 'Mural Diamond 3,5 kW', 'SRK35ZSX', null, null, 'SRK35ZSX-WF', 'SRC35ZSX-W', 3500, '3,5', '3,50 / 3,40', 'A+++ / A+++', '9,50', '5,10'),
      (13, 'Mono-split', 'SRK50ZSX-WF', 'Mural Diamond 5,0 kW', 'SRK50ZSX', null, null, 'SRK50ZSX-WF', 'SRC50ZSX-W3', 5000, '5,0', '5,00 / 4,50', 'A++ / A++', '8,30', '4,70'),
      (14, 'Mono-split', 'SRK60ZSX-WF', 'Mural Diamond 6,0 kW', 'SRK60ZSX', null, null, 'SRK60ZSX-WF', 'SRC60ZSX-W3', 6000, '6,0', '6,10 / 5,20', 'A++ / A++', '7,80', '4,70'),
      (20, 'Mono-split', 'SRK20ZS-WF', 'Mural Premium 2,0 kW', 'SRK20ZS', null, 'SRK20ZSX', 'SRK20ZS-WF', 'SRC20ZS-W', 2000, '2,0', '2,00 / 2,60', 'A+++ / A++', '8,50', '4,60'),
      (21, 'Mono-split', 'SRK25ZS-WF', 'Mural Premium 2,5 kW', 'SRK25ZS', null, 'SRK25ZSX', 'SRK25ZS-WF', 'SRC25ZS-W2', 2500, '2,5', '2,50 / 2,70', 'A+++ / A++', '8,50', '4,70'),
      (22, 'Mono-split', 'SRK35ZS-WF', 'Mural Premium 3,5 kW', 'SRK35ZS', null, 'SRK35ZSX', 'SRK35ZS-WF', 'SRC35ZS-W2', 3500, '3,5', '3,50 / 3,00', 'A++ / A++', '8,40', '4,70'),
      (23, 'Mono-split', 'SRK50ZS-WF', 'Mural Premium 5,0 kW', 'SRK50ZS', null, 'SRK50ZSX', 'SRK50ZS-WF', 'SRC50ZS-W', 5000, '5,0', '5,00 / 3,80', 'A++ / A++', '7,00', '4,60'),
      (30, 'Mono-split', 'SRF35ZS-W', 'Console double flux 3,5 kW', 'SRF35ZS', null, 'SRF35ZSX', 'SRF35ZS-W', 'SRC35ZS-W2', 3500, '3,5', '3,50 / 2,90', 'A++ / A++', '8,10', '4,70'),
      (31, 'Mono-split', 'SRF50ZSX-W', 'Console double flux 5,0 kW', 'SRF50ZSX', null, null, 'SRF50ZSX-W', 'SRC50ZSX-W3', 5000, '5,0', '5,00 / 4,10', 'A++ / A++', '7,50', '4,60'),
      (40, 'Mono-split', 'FDT40VH-SRC40ZSX', 'Cassette 900 4,0 kW', 'FDT40VH', null, null, 'FDT40VH', 'SRC40ZSX-W1', 4000, '4,0', '4,00 / 3,90', 'A+++ / A++', '8,63', '4,62'),
      (41, 'Mono-split', 'FDT50VH-SRC50ZSX', 'Cassette 900 5,0 kW', 'FDT50VH', null, null, 'FDT50VH', 'SRC50ZSX-W3', 5000, '5,0', '5,00 / 4,00', 'A++ / A++', '7,93', '4,63'),
      (42, 'Mono-split', 'FDT60VH-SRC60ZSX', 'Cassette 900 5,6 kW', 'FDT60VH', null, null, 'FDT60VH', 'SRC60ZSX-W3', 5600, '5,6', '5,60 / 5,20', 'A+++ / A++', '8,74', '5,00'),
      (43, 'Mono-split', 'FDT71VH-FDC71VNX', 'Cassette 900 7,1 kW', 'FDT71VH', 'FDC71VNX', null, 'FDT71VH', 'FDC71VNX-W', 7100, '7,1', '7,10 / 5,80', 'A++ / A++', '7,60', '4,61'),
      (44, 'Mono-split', 'FDT100VH-FDC100VNA', 'Cassette 900 10,0 kW monophasée', 'FDT100VH', 'FDC100VNA', null, 'FDT100VH', 'FDC100VNA-W', 10000, '10,0', '10,00 / 8,50', 'A++ / A++', '7,13', '4,60'),
      (45, 'Mono-split', 'FDT100VH-FDC100VSA', 'Cassette 900 10,0 kW triphasée', 'FDT100VH', 'FDC100VSA', null, 'FDT100VH', 'FDC100VSA-W', 10000, '10,0', '10,00 / 8,50', 'A++ / A++', '7,13', '4,60'),
      (50, 'Bi-split', 'SCM30ZS-W', 'Groupe extérieur bi-split 3,0 kW', 'SCM30ZS', null, null, '2 unités intérieures', 'SCM30ZS-W', 3000, '3,0', '3,00 / 3,30', 'A+++ / A++', '8,60', '4,80'),
      (51, 'Bi-split', 'SCM40ZS-W', 'Groupe extérieur bi-split 4,0 kW', 'SCM40ZS', null, null, '2 unités intérieures', 'SCM40ZS-W', 4000, '4,0', '4,00 / 4,10', 'A+++ / A++', '9,10', '4,70'),
      (52, 'Bi-split', 'SCM45ZS-W', 'Groupe extérieur bi-split 4,5 kW', 'SCM45ZS', null, null, '2 unités intérieures', 'SCM45ZS-W', 4500, '4,5', '4,50 / 4,10', 'A+++ / A++', '9,10', '4,70'),
      (60, 'Tri-split', 'SCM41ZS-W', 'Groupe extérieur tri-split 4,1 kW', 'SCM41ZS', null, null, '2 à 3 unités intérieures', 'SCM41ZS-W', 4100, '4,1', '4,00 / 3,40', 'A+++ / A++', '9,20', '4,60'),
      (61, 'Tri-split', 'SCM50ZS-W', 'Groupe extérieur tri-split 5,0 kW', 'SCM50ZS', null, null, '2 à 3 unités intérieures', 'SCM50ZS-W', 5000, '5,0', '5,00 / 4,70', 'A+++ / A++', '8,80', '4,60'),
      (62, 'Tri-split', 'SCM60ZS-W', 'Groupe extérieur tri-split 6,0 kW', 'SCM60ZS', null, null, '2 à 3 unités intérieures', 'SCM60ZS-W', 6000, '6,0', '6,00 / 4,70', 'A+++ / A++', '8,80', '4,60'),
      (70, 'Quadri-split', 'SCM71ZS-W', 'Groupe extérieur quadri-split 7,1 kW', 'SCM71ZS', null, null, '2 à 4 unités intérieures', 'SCM71ZS-W', 7100, '7,1', '7,10 / 6,70', 'A++ / A++', '8,30', '4,60'),
      (71, 'Quadri-split', 'SCM80ZS-W', 'Groupe extérieur quadri-split 8,0 kW', 'SCM80ZS', null, null, '2 à 4 unités intérieures', 'SCM80ZS-W', 8000, '8,0', '8,00 / 6,70', 'A++ / A++', '8,20', '4,60'),
      (80, '5 unités', 'SCM100ZS-W', 'Groupe extérieur 5 sorties 10,0 kW', 'SCM100ZS', null, null, '2 à 5 unités intérieures', 'SCM100ZS-W', 10000, '10,0', '10,00 / 6,80', 'A+++ / A+', '8,60', '4,50')
    ) as m(ord, sub, reference, designation, mkey, mkey2, anti, ui, ue, power_w, p_nom, pdesign, classe, seer, scop)
    order by 1
  loop
    select s.id, s.name
      into v_sub_id, v_sub
    from public.article_subcategories s
    where s.organization_id = v_org
      and s.category_id = v_cat_id
      and lower(translate(s.name, 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc'))
        = lower(translate(v_row.sub, 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc'))
    limit 1;

    v_desc := v_row.designation || ' — ' || v_row.reference || E'\n'
      || 'Pompe à chaleur air/air réversible Mitsubishi Heavy Industries, distribuée par ' || v_brand || E'.\n\n'
      || case when v_row.sub = 'Mono-split'
           then 'Unité intérieure : ' || v_row.ui || E'\n'
           else 'Configuration : ' || v_row.ui || E'\n'
         end
      || 'Unité extérieure : ' || v_row.ue || E'\n'
      || 'Puissance frigorifique nominale : ' || v_row.p_nom || E' kW\n'
      || 'Pdesign froid / chaud à -10 °C : ' || v_row.pdesign || E' kW\n'
      || 'Classe énergétique froid / chaud : ' || v_row.classe || E'\n'
      || 'SEER : ' || v_row.seer || E'\n'
      || 'SCOP, climat moyen : ' || v_row.scop || E'\n'
      || 'Fluide frigorigène : R32, PRP 675' || E'\n'
      || 'Pilotage : connectable à un réseau numérique' || E'\n\n'
      || 'TVA 5,5 % : éligible.' || E'\n'
      || 'Arrêté du 13 juillet 2026, article 278-0 bis A du CGI. Le taux réduit suppose aussi' || E'\n'
      || 'un logement achevé depuis plus de deux ans et l''attestation du client sur le devis.'
      || case when v_row.sub = 'Mono-split'
           then ''
           else E'\nEn multi-split, vérifier la classe de la combinaison réellement vendue.'
         end;

    select a.id, a.reference
      into v_article_id, v_found_ref
    from public.articles a
    where a.organization_id = v_org
      and a.id <> all(v_touched)
      and lower(translate(coalesce(a.categorie, ''), 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc')) like 'climatis%'
      and lower(translate(coalesce(a.sous_categorie, ''), 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc')) <> all(v_protected)
      and upper(regexp_replace(coalesce(a.reference, '') || ' ' || coalesce(a.designation, ''), '[^a-zA-Z0-9]', '', 'g'))
            like '%' || v_row.mkey || '%'
      and (
        v_row.mkey2 is null
        or upper(regexp_replace(coalesce(a.reference, '') || ' ' || coalesce(a.designation, ''), '[^a-zA-Z0-9]', '', 'g'))
             like '%' || v_row.mkey2 || '%'
      )
      and (
        v_row.anti is null
        or upper(regexp_replace(coalesce(a.reference, '') || ' ' || coalesce(a.designation, ''), '[^a-zA-Z0-9]', '', 'g'))
             not like '%' || v_row.anti || '%'
      )
    order by
      case
        when upper(regexp_replace(coalesce(a.reference, ''), '[^a-zA-Z0-9]', '', 'g')) like '%' || v_row.mkey || '%'
        then 0 else 1
      end,
      a.updated_at desc nulls last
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
        'Unité', true, v_row.power_w, 'catalogue:yack-clim-tva55', now()
      )
      returning id into v_article_id;
      v_created := v_created + 1;
      raise notice 'Créé : % — %', v_row.reference, v_row.designation;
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
          taux_tva = 5.5,
          power_w = v_row.power_w,
          source_reference = 'catalogue:yack-clim-tva55',
          actif = true,
          updated_at = now()
      where id = v_article_id;
      v_updated := v_updated + 1;
      raise notice 'Conservé : % (déjà en base sous la référence %)', v_row.reference, v_found_ref;
    end if;

    v_touched := v_touched || v_article_id;
  end loop;

  -- Tout le reste de la climatisation YACK : non éligible, on désactive.
  for v_row in
    select a.id, a.reference, a.designation, coalesce(a.sous_categorie, '') as sous_categorie
    from public.articles a
    where a.organization_id = v_org
      and a.actif is not false
      and a.id <> all(v_touched)
      and lower(translate(coalesce(a.categorie, ''), 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc')) like 'climatis%'
      and lower(translate(coalesce(a.sous_categorie, ''), 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc')) <> all(v_protected)
      and (
        lower(translate(coalesce(a.marque, ''), 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc')) like '%yack%'
        or exists (
          select 1 from public.article_brands b
          where b.id = a.brand_id
            and lower(translate(b.name, 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc')) like '%yack%'
        )
      )
    order by a.reference
  loop
    update public.articles
    set actif = false,
        taux_tva = 20,
        updated_at = now()
    where id = v_row.id;
    v_off := v_off + 1;
    raise notice 'Désactivé, non éligible : % — % [%]', v_row.reference, v_row.designation, v_row.sous_categorie;
  end loop;

  -- Les groupes dont le matériel principal vient d'être désactivé.
  update public.article_bundles b
  set actif = false, updated_at = now()
  where b.organization_id = v_org
    and b.actif is not false
    and exists (
      select 1
      from jsonb_array_elements(coalesce(b.items, '[]'::jsonb)) elem
      join public.articles a on a.id::text = elem->>'articleId'
      where coalesce(elem->>'role', 'principal') = 'principal'
        and a.actif = false
        and a.organization_id = v_org
        and lower(translate(coalesce(a.categorie, ''), 'àâäéèêëïîôöùûüç', 'aaaeeeeiioouuuc')) like 'climatis%'
    );
  get diagnostics v_bundles = row_count;

  raise notice '---';
  raise notice 'Marque : % · Dossier : %', v_brand, v_cat;
  raise notice 'Éligibles TVA 5,5 %% : % créés, % conservés, 26 attendus au total.', v_created, v_updated;
  raise notice 'Non éligibles désactivés : % articles, % groupes.', v_off, v_bundles;
end $$;
