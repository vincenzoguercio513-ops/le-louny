# Le Louny, site vitrine

Site statique de **Le Louny**, brasserie & bar place de l’Hôtel de Ville à Moret-Loing-et-Orvanne (77).

- `index.html` : accueil (la maison, ardoise de la semaine, formules du midi, avis, horaires & accès)
- `carte.html` : la carte complète, illustrée plat par plat à la craie (imprimable)
- `assets/` : styles, script et images

Aucune étape de build : HTML, CSS et JavaScript natifs. Hébergé sur Render (static site, plan gratuit) via `render.yaml`.

## Mettre la carte à jour
Les plats et les prix sont directement dans `carte.html` (et l’aperçu dans la section « ardoise » de `index.html`). Modifier, committer, pousser : Render redéploie tout seul.

## Crédits
- Photo de Moret-sur-Loing : David Mapletoft, CC BY 2.0 (Wikimedia Commons)
- Photos des plats : Unsplash (licence Unsplash), à remplacer idéalement par les photos du restaurant
- Polices : Playfair Display SC, Karla, Caveat (licence OFL), hébergées dans `assets/fonts` pour ne rien charger depuis Google
- Plan d’accès Google Maps : chargé seulement après accord du visiteur (`assets/js/consent.js`)
