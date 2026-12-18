# Fianakaviana

**Fianakaviana** (« famille » en malgache) : l'arbre de votre famille, ses générations et ses anniversaires.
Application web progressive (PWA), pensée d'abord pour le téléphone.

- **Frontend** : React 19 + React Router 7 + Motion, Vite, JavaScript (pas de TypeScript).
- **Backend** : Node.js natif, qui sert l'API REST et le frontend buildé (ou fonction Vercel).
- **Stockage** : fichiers JSON (`data/`) en local, Firestore en production.

---

## Démarrage rapide

```bash
npm install
npm run dev        # lance Vite + le serveur JSON (port 3210) en une seule commande
```

L'application est disponible sur http://localhost:5173.

| Commande | Rôle |
|---|---|
| `npm run dev` | Développement : Vite + API démarrés ensemble (proxy `/api`) |
| `npm run build` | Build de production dans `dist/` |
| `npm run server` | Lance uniquement le serveur Node (API + `dist/` s'il existe) |
| `npm start` | Build puis serveur : mode production complet |
| `npm run create-admin -- <email> "<mot de passe>"` | Crée un compte administrateur Firebase |

**Administration** : authentification **Firebase Authentication** (email + mot de passe), y compris en local.
Les données restent dans des fichiers JSON en local (`.env.local` : `STORAGE_DRIVER=file`).
Mise en place unique :

1. Console Firebase → Authentication → **Commencer**, puis fournisseur **Email/Mot de passe** → Activer.
2. `npm run create-admin -- vous@exemple.com "un mot de passe de 8 caractères ou plus"`
3. Connexion sur `/admin` avec cet email. L'œil du champ mot de passe l'affiche ou le masque.
   Pour changer de mot de passe, relancez `npm run create-admin` avec le même email et le nouveau mot de passe.

---

## Accès : chacun ne voit que ses familles

Il n'y a pas de compte visiteur. Chaque famille possède un **code de partage** de 6 caractères
(ex. `QE5 FWK`, sans 0/O ni 1/I/L pour éviter les erreurs de lecture).

1. L'admin partage le lien `/f/<code>` ou dicte le code.
2. Le visiteur ouvre le lien, ou entre le code sur l'accueil.
3. La famille est mémorisée **sur son appareil** et apparaît dans « Mes familles ».

Le serveur ne liste jamais les familles aux visiteurs : la liste et l'accès par identifiant sont
réservés à l'admin. Changer le code d'une famille invalide l'ancien lien.

### Routes

| Route | Accès | Contenu |
|---|---|---|
| `/` | public | « Mes familles » (mémorisées sur l'appareil) ou saisie du code |
| `/f/:code` | public, par code | Arbre interactif ; outils d'ajout et d'édition en mode admin |
| `/f/:code/anniversaires` | public, par code | Aujourd'hui, 60 prochains jours, date au choix |
| `/f/:code/stats` | admin | Chiffres de la famille |
| `/admin` | connexion | Gestion des familles : création, partage du code, renommage, suppression |

---

## Fonctionnalités

### Arbre
- Fiches typographiques (prénom, nom, années), connecteurs orthogonaux arrondis, unions en émeraude.
- Déplacement au doigt, pinch-to-zoom, molette ; ouverture à un zoom lisible sur téléphone.
- Recherche flottante (insensible aux accents) ; filtres branche, ancêtres, descendants.
- Fiche de la personne : feuille glissante sur téléphone (fermeture au glisser), panneau latéral sur bureau.
- Impression sur A4 paysage (bureau).

### Administration
- **Ajout rapide** depuis une personne : enfant, conjoint(e) ou parent, déjà relié.
  Le second parent est proposé automatiquement ; « Ajouter et continuer » enchaîne les enfants.
- Formulaire complet : photo (redimensionnée à 256 px), coordonnées, toutes les relations.
- Partage natif du lien (`navigator.share`) ou copie, nouveau code, renommage, suppression.

### PWA
- Installable, coquille disponible hors ligne, dernière version des familles consultées en cache.
- **Fenêtre de mise à jour** : la nouvelle version ne s'active que si l'utilisateur l'accepte.
- Loader de marque (une famille qui se dessine), écran de démarrage, animations au ressort,
  `prefers-reduced-motion` respecté.

---

## Modèle de données

```
data/
├── families.json            # index : [{ id, nom, description, code, createdAt }]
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

Les routes marquées admin exigent `Authorization: Bearer <jeton d'identité Firebase>` d'un compte portant la revendication `admin`.

| Méthode | Route | Accès | Rôle |
|---|---|---|---|
| GET | `/api/session` | admin | Vérifie le jeton Firebase et le droit `admin` |
| GET | `/api/share/:code` | public | Famille complète par son code |
| GET / POST | `/api/families` | admin | Liste (avec codes) / création |
| GET / PUT / DELETE | `/api/families/:fid` | admin | Lecture / renommage / suppression |
| POST | `/api/families/:fid/code` | admin | Nouveau code de partage |
| POST | `/api/families/:fid/persons` | admin | Ajouter une personne (accepte `childrenIds`) |
| PUT / DELETE | `/api/families/:fid/persons/:pid` | admin | Modifier / supprimer une personne |

---

## Structure du code

```
server/                  API Node : auth, validation généalogique, stockage file/Firestore
api/[...path].js         Même API en fonction Vercel
src/
├── main.jsx, App.jsx    Routes, toasts, fenêtre de mise à jour
├── styles.css           Design system, mobile d'abord
├── lib/                 genealogy.js (layouts, stats, événements), api, session, pwa,
│                        myFamilies (mémoire de l'appareil), useFamily (chargement par code)
├── components/          TreeCanvas, PersonCard, PersonProfile, Sheet, Loader, TabBar,
│                        SearchPerson, PersonPicker, Segmented, JoinForm, UpdatePrompt, Toast
├── pages/               Home, FamilyLayout, TreePage, EventsPage, StatsPage
└── admin/               AdminPage, Login, AdminFamilies, QuickAdd, PersonForm
design-system/           MASTER.md : règles de design
```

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
| `FIREBASE_SERVICE_ACCOUNT` | | Clé de service (JSON ou base64) : vérification des admins et Firestore |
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
   `NODE_ENV=production`, `FIREBASE_PROJECT_ID`. Les comptes admin sont gérés dans Firebase Authentication
   (`npm run create-admin`), il n'y a plus de mot de passe à placer dans l'environnement.
5. Importer le dépôt dans Vercel (build `npm run build`, configuré dans `vercel.json`).

Sécurité de la connexion : le blocage des essais répétés, le hachage des mots de passe
est assuré par Firebase Authentication. Les jetons d'identité durent 1 h et sont renouvelés automatiquement ;
retirer le droit `admin` d'un compte prend effet au plus tard à l'expiration de son jeton.
