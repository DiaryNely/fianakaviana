# Arbres généalogiques

Application de visualisation et de gestion d'arbres généalogiques multi-familles.
Chaque famille possède son propre arbre, ses personnes, ses relations et ses statistiques,
le tout stocké **exclusivement dans des fichiers JSON** (aucune base de données).

- **Frontend** : Vue 3 + Vite, JavaScript uniquement (pas de TypeScript).
- **Backend** : Node.js natif (zéro dépendance), qui sert l'API REST et le frontend buildé.
- **Stockage** : fichiers JSON dans `data/`, écrits de façon atomique et sérialisée.

---

## Démarrage rapide

```bash
npm install
npm run dev        # lance Vite + le serveur JSON (port 3210) en une seule commande
```

L'application est disponible sur http://localhost:5173.

| Commande | Rôle |
|---|---|
| `npm run dev` | Développement : Vite + API JSON démarrés ensemble (proxy `/api`) |
| `npm run build` | Build de production dans `dist/` |
| `npm run server` | Lance uniquement le serveur Node (API + `dist/` s'il existe) |
| `npm start` | Build puis serveur : mode production complet |

**Connexion administrateur par défaut** : `admin` / `admin123`
(modifiable via les variables d'environnement `ADMIN_USER` et `ADMIN_PASS`).

---

## Parcours utilisateur

### Deux rôles, deux accès

| Rôle | Accès | Ce qu'il voit |
|---|---|---|
| **Administrateur** | Se connecte sur `/` (page de login, seule entrée de l'app) | Liste des familles, dashboards, création/édition/suppression |
| **Membre d'une famille (client)** | Reçoit de l'admin le lien `/famille/<id>/arbre` | Uniquement l'arbre et les événements de sa famille, en lecture seule |

Sur la page `/familles`, chaque carte de famille possède un bouton **« Copier le lien »**
qui produit l'URL de consultation à transmettre aux membres.

### Routes

| Route | Protection | Contenu |
|---|---|---|
| `/` | publique | Connexion administrateur |
| `/familles` | admin | Gestion des familles (création, lien de partage, suppression) |
| `/famille/:id/arbre` | publique (via lien) | Arbre interactif ; outils d'édition visibles en mode admin |
| `/famille/:id/evenements` | publique (via lien) | Anniversaires de naissance et de décès pour une date |
| `/famille/:id/admin` | admin | Dashboard statistique de la famille |

---

## Fonctionnalités

### Arbre généalogique (cœur de l'application)

- Rendu type **outil de diagramme** (inspiration draw.io) : cartes-personnes reliées par des
  connecteurs orthogonaux à coins arrondis avec points d'ancrage. Filiation en gris,
  unions en vert émeraude.
- **Navigation libre** : pan à la souris ou au doigt, zoom molette, **pinch-to-zoom tactile**,
  boutons zoom +/-/ajuster.
- **Carte personne** : photo (ou initiales) pleine hauteur, liseré de genre, nom,
  date de naissance, date de décès ou âge. `-` pour les données inconnues.
- **Panneau de détails** au clic : identité complète, coordonnées, statut vivant/décédé
  calculé automatiquement, et proches cliquables (parents, conjoints, enfants) avec photos.
  Sur mobile, le panneau devient un bottom-sheet.
- **Filtres** depuis une personne : descendants seuls, ancêtres seuls (pedigree),
  branche familiale complète, recentrage, retour à l'arbre complet.
- **Recherche** par nom/prénom (insensible aux accents) avec autocomplétion ;
  si la personne est hors du filtre actif, l'arbre complet est restauré et centré sur elle.
- **Impression** : imprime exactement l'arbre affiché (famille, personne, filtre actifs),
  mis à l'échelle sur A4 paysage, sans interface.

### Mode administrateur (même interface d'arbre)

Le principe : **client = consultation, admin = la même page avec l'édition activée**.
Aucune page de gestion séparée.

- Ajout, modification, suppression de personnes (formulaire en 3 sections :
  identité + photo, coordonnées, relations).
- Sélecteurs de relations modernes : recherche avec autocomplétion, sélection en puces
  avec avatars (père, mère, conjoints, enfants).
- Raccourcis depuis le panneau de détails : ajouter un enfant, un conjoint, des parents
  (formulaire prérempli).
- Photos redimensionnées côté client (max 256 px) et stockées en base64 dans le JSON.

### Dashboard par famille (admin)

Statistiques **calculées dynamiquement** depuis le JSON, jamais stockées :
personnes totales / vivantes / décédées, hommes / femmes, générations, relations
(unions + filiations), anniversaires du jour et à venir (30 jours), anniversaires
de décès à venir, doyen(ne), âge moyen.

### Événements familiaux

Pour une date donnée (aujourd'hui par défaut) : anniversaires de naissance
(avec âge atteint si vivant) et anniversaires de décès (années écoulées),
toujours pour la famille sélectionnée.

---

## Modèle de données

```
data/
├── families.json            # index : [{ id, nom, description, createdAt }]
└── families/
    ├── rakotomalala.json    # une famille = un fichier indépendant
    └── durand.json
```

Une personne :

```json
{
  "id": "p-1a2b3c4d",
  "nom": "Rakotomalala",
  "prenom": "Paul",
  "genre": "M",
  "photo": "data:image/jpeg;base64,...",
  "dateNaissance": "1958-01-10",
  "dateDeces": null,
  "telephone": "+261 34 12 345 67",
  "adresse": "Isoraka, Antananarivo",
  "pereId": "r1",
  "mereId": "r2",
  "conjointIds": ["r4"]
}
```

Principes :

- Les relations utilisent **uniquement des identifiants** ; jamais de duplication de données.
- Les **enfants sont déduits** de `pereId`/`mereId` (pas de liste redondante).
- Les **conjoints sont symétriques** : le serveur maintient la réciprocité automatiquement.
- Le statut vivant/décédé découle de `dateDeces` (null = vivant).
- L'arbre, les statistiques et les événements sont **reconstruits en JavaScript** à la volée.

### Intégrité garantie par le serveur

- Écritures **atomiques** (fichier temporaire + rename) et **sérialisées** par fichier
  (aucune corruption par écritures concurrentes).
- Validation avant chaque écriture : parents existants, pas d'auto-parenté,
  **détection de cycles généalogiques**, cohérence des dates, symétrie des unions.
- Suppression propre : toutes les références vers la personne supprimée sont nettoyées.

---

## API REST

Toutes les routes de modification exigent `Authorization: Bearer <token>`.

| Méthode | Route | Rôle |
|---|---|---|
| POST | `/api/login` | Connexion admin, retourne un token de session |
| POST | `/api/logout` | Invalidation du token |
| GET | `/api/families` | Liste des familles (+ nombre de membres) |
| POST | `/api/families` | Créer une famille (admin) |
| GET | `/api/families/:fid` | Famille complète avec ses personnes |
| PUT / DELETE | `/api/families/:fid` | Modifier / supprimer une famille (admin) |
| POST | `/api/families/:fid/persons` | Ajouter une personne (admin) |
| PUT | `/api/families/:fid/persons/:pid` | Modifier une personne et ses relations (admin) |
| DELETE | `/api/families/:fid/persons/:pid` | Supprimer une personne (admin) |

---

## Structure du code

```
server/index.js              # Serveur HTTP Node natif : API + statique + validation
data/                        # Base de données 100 % JSON
src/
├── main.js / App.vue        # Bootstrap Vue + layout
├── router/index.js          # Routes et guard admin
├── stores/appStore.js       # Store réactif (familles, session, CRUD)
├── services/api.js          # Client fetch de l'API
├── utils/
│   ├── genealogy.js         # Cœur métier : construction d'arbre, layouts
│   │                        # (forêt de couples, pedigree, branche), filtres,
│   │                        # statistiques, événements, recherche
│   └── format.js            # Dates, noms, âges
├── components/
│   ├── TreeCanvas.vue       # Canvas zoom/pan/pinch + rendu SVG des connecteurs
│   ├── PersonNode.vue       # Carte personne du diagramme
│   ├── PersonDetails.vue    # Panneau de détails et actions
│   ├── PersonForm.vue       # Formulaire admin (3 sections)
│   ├── PersonPicker.vue     # Sélecteur de personnes (chips + autocomplétion)
│   ├── SearchBar.vue        # Recherche globale de l'arbre
│   ├── NavBar.vue           # Navigation adaptée au rôle
│   ├── AppModal.vue         # Modale accessible (Échap, overlay, focus)
│   └── AppIcon.vue          # Icônes SVG internes (stroke 1.75)
├── views/
│   ├── LoginView.vue        # / : connexion admin
│   ├── HomeView.vue         # /familles : gestion + lien de partage
│   ├── TreeView.vue         # Arbre (consultation + administration)
│   ├── EventsView.vue       # Événements par date
│   └── DashboardView.vue    # Statistiques par famille
└── style.css                # Design system « Atelier »
design-system/               # MASTER.md : source de vérité du design
```

### Design system « Atelier »

Langage d'outil de diagramme : typographie **Geist** (données en **Geist Mono**),
neutres zinc, accent unique émeraude, rayon 8 px, grille de points sur le canvas.
Détails et interdits dans [design-system/arbre-genealogique/MASTER.md](design-system/arbre-genealogique/MASTER.md).
Responsive mobile / tablette / desktop, `prefers-reduced-motion` respecté, contrastes AA.

---

## Déploiement

L'application a besoin d'un **hébergeur Node** (l'API écrit des fichiers) :
Render, Railway, Fly.io, VPS. Un hébergement statique seul (Cloudflare Pages,
Netlify) ne suffit pas.

Exemple Render (Web Service) :

- **Build command** : `npm ci && npm run build`
- **Start command** : `node server/index.js`
- Le serveur lit `process.env.PORT` automatiquement.

Variables d'environnement :

| Variable | Défaut | Rôle |
|---|---|---|
| `PORT` | `3210` | Port d'écoute |
| `ADMIN_USER` / `ADMIN_PASS` | `admin` / `admin123` | Identifiants admin (à changer en production) |
| `DATA_DIR` | `./data` | Emplacement des JSON ; pointer vers un disque persistant en production |

Au premier démarrage sur un `DATA_DIR` vide, le serveur y copie les données seed du dépôt.

> **Attention** : sur un hébergeur à système de fichiers éphémère (Render sans disque),
> les modifications sont perdues à chaque redéploiement. Monter un disque persistant
> et définir `DATA_DIR` en conséquence.


---

## Production : Vercel + Firestore

Le stockage est interchangeable (`STORAGE_DRIVER=file|firestore`). En local, les fichiers JSON suffisent.
Sur Vercel, les données sont dans **Firestore** (projet Firebase `fianakaviana-66607`), accessibles
uniquement via l'API (SDK admin) : `firestore.rules` interdit tout accès direct depuis un navigateur.

1. Console Firebase → Paramètres du projet → Comptes de service → **Générer une clé privée** (ne jamais la committer).
2. Migrer les données existantes :
   `FIREBASE_SERVICE_ACCOUNT="$(cat cle.json)" npm run migrate:firestore`
3. Publier les règles : `npx -y firebase-tools@latest deploy --only firestore:rules`
4. Variables d'environnement Vercel : `STORAGE_DRIVER=firestore`, `FIREBASE_SERVICE_ACCOUNT` (JSON de la clé),
   `NODE_ENV=production`, `ADMIN_USER`, `ADMIN_PASS_HASH` (`npm run hash-password -- "<mot de passe>"`),
   `SESSION_SECRET` (généré par la même commande).
5. Importer le dépôt dans Vercel (build `npm run build`, configuré dans `vercel.json`).

Limites en serverless : la limitation des tentatives de connexion et la révocation de jeton sont
par instance (non partagées). Les jetons expirent de toute façon après 8 h.
