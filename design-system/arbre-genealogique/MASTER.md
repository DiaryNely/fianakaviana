# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** Arbre Généalogique
**Generated:** 2026-07-11 (v2, refonte « Atelier », langage outil de diagramme façon draw.io)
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
