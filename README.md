# Le Louny, site vitrine

Site statique de **Le Louny**, brasserie & bar place de l’Hôtel de Ville à Moret-Loing-et-Orvanne (77).

- `index.html` : accueil (la maison, ardoise de la semaine, formules du midi, avis, horaires & accès)
- `carte.html` : la carte complète, illustrée plat par plat à la craie (imprimable)
- `assets/` : styles, script et images
- `robots.txt`, `sitemap.xml`, `llms.txt` (résumé pour les moteurs d’IA), `404.html`

Référencement : les adresses complètes (canonique, images de partage, sitemap, llms.txt, données structurées) utilisent `https://le-louny.onrender.com`. À remplacer partout le jour où le site a son propre nom de domaine. Si la carte change, mettre aussi à jour `llms.txt` et le bloc « Menu » en tête de `carte.html`.

Aucune étape de build : HTML, CSS et JavaScript natifs. Hébergé sur Render (static site, plan gratuit) via `render.yaml`.

## Montage des plats en 3D
Sur `carte.html`, un clic sur un plat ouvre son montage en 3D, étape par étape.
- `assets/js/carte-3d.js` : ouvre la fenêtre et charge le moteur au premier clic seulement
- `assets/js/dish3d.js` : moteur 3D compilé (three.js), ne pas modifier à la main
- `tools/dish3d/src.js` : source des 15 plats (formes, couleurs, étapes)

Après une modification de `src.js` :

```
cd tools/dish3d && npm install && npm run build
```

Pour un nouveau plat : ajouter une entrée dans `DISHES` (dans `src.js`) et `data-dish="cle"` sur son `<li>` dans `carte.html`.

## Mettre la carte à jour
Les plats et les prix sont directement dans `carte.html` (et l’aperçu dans la section « ardoise » de `index.html`). Modifier, committer, pousser : Render redéploie tout seul.

## Crédits
- Photo de Moret-sur-Loing : David Mapletoft, CC BY 2.0 (Wikimedia Commons)
- Photos des plats : Unsplash (licence Unsplash), à remplacer idéalement par les photos du restaurant
- Polices : Playfair Display SC, Karla, Caveat (licence OFL), hébergées dans `assets/fonts` pour ne rien charger depuis Google
- Plan d’accès Google Maps : chargé seulement après accord du visiteur (`assets/js/consent.js`)

## Politique cookies

`cookies.html` décrit ce que le site enregistre. Si un nouvel outil tiers est ajouté (statistiques, réservation en ligne, vidéo), il faut l’ajouter au tableau de cette page et le bloquer derrière un accord, comme le plan Google Maps (`assets/js/consent.js`).
