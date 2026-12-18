# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** Fianakaviana (« famille » en malgache)
**Generated:** 2026-07-11 (v3, refonte « Fianakaviana » : app ouverte)
**Category:** Outil de visualisation généalogique (canvas de diagramme + admin minimal)
**Dials:** VARIANCE 4 / MOTION 3 / DENSITY 5

---

## Design Read

Outil de diagramme précis (référence : draw.io, Linear). Audience : membres d'une famille
via lien partagé + un administrateur. Neutres zinc froids, un seul accent émeraude,
typographie sans-serif Geist, données en Geist Mono. Aucun serif, aucun fond parchemin.

## Color Palette

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Accent (unique) | `#047857` | `--color-primary` |
| Accent hover | `#065f46` | `--color-primary-hover` |
| Accent soft | `#ecfdf5` | `--color-primary-soft` |
| Ink (boutons primaires) | `#18181b` | `--color-ink` |
| Background | `#fafafa` | `--color-background` |
| Surface | `#ffffff` | `--color-surface` |
| Foreground | `#18181b` | `--color-foreground` |
| Muted text | `#52525b` | `--color-muted-text` |
| Border | `#e4e4e7` | `--color-border` |
| Destructive | `#dc2626` | `--color-destructive` |
| Homme (sémantique) | `#2563eb` | `--color-male` |
| Femme (sémantique) | `#db2777` | `--color-female` |
| Connecteurs | `#a1a1aa` | `--color-edge` |

Verrou couleur : émeraude est le SEUL accent (liens, focus, sélection, unions, chips).
Les couleurs de genre n'apparaissent que sur le bandeau des nœuds, jamais seules
(le genre est aussi écrit en toutes lettres dans le panneau de détails).

## Typography

- **UI:** Geist (400/500/600/700), letter-spacing négatif léger sur les titres.
- **Données (dates, stats, compteurs):** Geist Mono.
- Base 15px. Titres : h1 22 / h2 17 / h3 14. Pas de serif.

## Shape & Depth

- Rayon unique : 8px (cartes, boutons, inputs, modales) ; 4px pour les micro-éléments ; 999px pour chips.
- Ombres discrètes (`--shadow-sm/md/lg`), jamais de glow.
- Profondeur par bordures zinc avant tout.

## Composants clés

- **Nœud personne** : table façon draw.io. Bandeau titre (fond teinté genre + liseré 3px,
  avatar 22px, nom, † si décédé) + lignes de données (label uppercase 10px / valeur mono) :
  naissance, puis décès ou âge. 200×82px.
- **Connecteurs** : orthogonaux à coins arrondis (rayon 8), points d'ancrage (cercles 3px
  blancs cerclés) aux extrémités. Filiation en zinc 1.5px, union en émeraude 2px.
- **Canvas** : grille de points 24px sur fond zinc-50, zoom/pan, contrôles empilés en bas à droite.
- **Boutons** : primary = ink plein ; accent = émeraude plein (création) ; outline / ghost neutres ;
  danger rouge confirmé par modale. `:active` translateY(1px).
- **Login** : split 50/50, panneau gauche sombre (#101012 + grille de points) avec message,
  formulaire à droite. Entrée unique de l'app (`/`).

## Accès

- `/` = login admin. `/familles` et `/famille/:id/admin` = admin uniquement.
- `/famille/:id/arbre` et `/famille/:id/evenements` = publics, accessibles par lien transmis.

## Interdits (anti-slop)

- Zéro em-dash (—) dans toute chaîne visible.
- Pas d'emoji comme icône, SVG stroke 1.75 uniquement.
- Pas de serif, pas de palette parchemin/beige, pas de violet IA, pas de glow.
- Un seul accent sur toute l'app ; hover sans décalage de layout ; focus toujours visible.
- `prefers-reduced-motion` respecté ; contraste AA minimum.


---

## Révision v3 (2026-12-18) : identité Fianakaviana

Cette section **prévaut** sur les règles ci-dessus en cas de conflit.

- **Nom** : Fianakaviana. Plus jamais « Arbres généalogiques » dans l'interface.
- **App ouverte** : `/` = accueil public (liste des familles). `/admin` = connexion, entrée discrète
  (lien « Espace admin » dans la barre). `/familles` et `/famille/:id/admin` restent réservés à l'admin.
- **Palette** : Forêt `#0B3D2E` (encre, boutons primaires), Émeraude `#047857` (accent), Soie `#F6F7F3`
  (fond), Brume `#DDE4DC` (bordures), Encre `#14231C` (texte),
- **Typographie** : Bricolage Grotesque (nom, titres), Geist (texte), Geist Mono (données).
- **Pas de motif décoratif** : aucune bande, aucune texture, aucun bandeau. La hiérarchie typographique fait l'identité.
- **Accueil** : liste en lignes (nom en grand, description, effectif), pas de grille de cartes.


---

## Révision v4 (2026-12-18) : React, mobile d'abord

Cette section **prévaut** sur toutes les précédentes.

- **Stack** : React 19, React Router 7, Motion. Styles dans `src/styles.css`, écrits mobile d'abord
  (base = téléphone, `min-width: 720px` tablette, `min-width: 960px` bureau).
- **Accès** : l'accueil montre uniquement « Mes familles » (mémorisées sur l'appareil après un lien ou un code).
  Aucun annuaire public des familles.
- **Pas de cartes empilées** : listes à filets fins, grands titres, feuilles glissantes depuis le bas
  (dialogue centré dès 720 px, panneau latéral pour la fiche personne dès 960 px).
- **Rayons** : 12 px (champs, boutons), 14 px (fiches de l'arbre), 20 à 24 px (feuilles, blocs).
- **Motion** : ressorts (`stiffness` 320 à 500) pour feuilles, onglets, toasts, fenêtre de mise à jour ;
  un seul enchaînement d'entrée par écran ; `MotionConfig reducedMotion="user"`.
- **Loader** : la famille qui se dessine (parent, liens, enfants), jamais de spinner générique.
- **Cibles tactiles** : 44 px minimum, champs en 16 px (pas de zoom iOS), zones sûres respectées.

---

## Révision v5 (2026-12-18) : « Allée des baobabs »

Cette section **prévaut** sur toutes les précédentes (le vert forêt et la soie sont abandonnés).

- **Palette** : Jacaranda `#5A3A9E` (champs de couleur, en-têtes), Nuit `#1A1240` (texte, boutons, barre d'onglets),
  Safran `#FFB02E` (accent : sélection, liens d'union, actions), Brume `#F0EDF8` (fond), Lagon `#17807D` et
  Latérite `#D2431D` (bandeaux de familles). Teintes de genre : violet pâle `#E4DCF7`, safran pâle `#FFE6B8`.
- **Typographie** : Gabarito (titres, noms), Figtree (texte), DM Mono (années, codes). Pas de Syne : trop large pour les noms malgaches.
- **Geste fort unique** : l'accueil sans famille (champ jacaranda, baobabs en silhouette, soleil safran qui se lève).
  Ailleurs, la couleur s'exprime en grands aplats : bandeaux de familles, en-tête de fiche, chiffres, anniversaire du jour.
- **Formes** : boutons et onglets en pastille (999 px), fiches de l'arbre 22 px, bandeaux 26 px, feuilles 30 px.
  Pas de cartes blanches empilées, pas de filets décoratifs hors tableaux de faits.
- **Navigation mobile** : pastille de nuit flottante (onglet actif en safran, libellé visible seulement sur l'actif).
- **Interdits** : fond sombre généralisé, dégradés décoratifs, motif de tissage, emoji, vert.
