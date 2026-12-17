# Mon cheminement (Conception d'une plateforme de planification d'études)

Réalisé pour le cours IFT2255, `Mon cheminement` nous permet de concevoir un outil qui sert à accompagner l'étudiant dans son choix de cours et dans la planification de son cheminenemet.
Une fois sa planification terminée, l'étudiant peut transmettre cette planification au TGDE ou procéder lui-même à son inscription sur la plateforme de l'établissement.

# État du prototype

Le catalogue regroupe les cours Planifium du programme choisi et les projets et postes de démonstration. Le navigateur récupère les fiches auprès de notre API REST Node.js, qui interroge Planifium et conserve un cache de cinq minutes en mémoire. Le profil, les cours réussis et les plans par session sont enregistrés automatiquement en JSON dans `localStorage`. Les plans conservent les sigles et les créneaux choisis. Avant un ajout, un remplissage automatique ou un export, le serveur valide les règles à partir de son propre catalogue. En cas de refus ou de panne du serveur, aucun ajout n'est enregistré. Au rechargement, le catalogue fournit les fiches et les crédits. L’export JSON permet de télécharger le plan.

- Automne 2026 est la session de référence B3. Les choix des sessions suivantes portent le statut « Intention ». Un préalable planifié dans une session antérieure peut autoriser une intention et reste distinct d’un cours réussi.
- Le plan signale les cours devenus hors programme. Un ajout refusé pour préalable, doublon, plafond de 18 crédits ou conflit d’horaire laisse le plan sauvegardé intact. Une erreur d’écriture conserve le profil ou le plan précédent.
- Les créneaux de démonstration et les dates du calendrier sont indicatifs. La disponibilité saisonnière vient de Planifium lorsqu’elle est fournie. Les horaires réels par section et les places disponibles ne sont pas intégrés.
- Les demandes de projet sont simulées en mémoire. Pour reproduire T11, la simulation fixe une échéance 14 jours après la création et affiche l’alerte à 7 jours ou moins. Une demande sans réponse devient « Expirée » après l’échéance. Elle disparaît au rechargement.
- L’inscription officielle, l’envoi au TGDE, les réponses des superviseurs, les notifications externes et le stockage serveur décrit en B2 et B4 restent hors prototype. Les segments communs aux chemins du programme sont lus depuis Planifium pour signaler les cours obligatoires du tronc commun. Après effacement du stockage du navigateur, le catalogue peut être rechargé depuis Planifium et les données personnelles sont perdues. L’import d’un export JSON reste à réaliser.

# Installation et exécution

## Avec Docker (recommandé pour la remise)

Il faut seulement Docker en cours d'exécution ; il n'est pas nécessaire d'installer Node.js sur le poste. Depuis la racine du dépôt, construire l'image :

```sh
docker build -t mon-cheminement .
```

Démarrer l'application :

```sh
docker run --rm -p 127.0.0.1:8000:8000 mon-cheminement
```

Ouvrir [http://localhost:8000](http://localhost:8000). Arrêter le conteneur avec `Ctrl+C`.

Lancer les tests dans un autre conteneur (sans démarrer l'application manuellement) :

```sh
docker run --rm mon-cheminement npm test
```

L'image contient Node.js 22, le frontend, le backend et les tests. Aucune variable d'environnement n'est obligatoire : le Dockerfile configure `HOST=0.0.0.0` et `PORT=8000` dans le conteneur. Aucun fichier `.env` ni aucune base de données n'est requis. La création de l'image nécessite Internet pour télécharger l'image de base si elle n'est pas déjà disponible. L'application doit ensuite pouvoir accéder à Planifium ; les tests utilisent uniquement des données simulées.

## Sans Docker

Il faut Node.js 18 ou plus récent (aucune dépendance npm externe et aucune base de données à installer).

Depuis la racine du dépôt :

```sh
npm start
```

Ouvrir [http://localhost:8000](http://localhost:8000) dans le navigateur. Le serveur sert à la fois les fichiers de l'application et l'API REST. Il ne faut plus lancer uniquement `python -m http.server` ni ouvrir directement `index.html`.

Pour arrêter le serveur, appuyer sur `Ctrl+C`.

Aucune variable d'environnement n'est obligatoire. `PORT` permet de remplacer le port 8000 et `HOST` l'adresse d'écoute locale (par défaut `127.0.0.1`).

# Vérification (B3 et API REST)

Depuis la racine du dépôt :

```sh
npm test
```

Les tests vérifient les 19 scénarios B3, les règles supplémentaires et les routes HTTP de notre API. Planifium est simulé pendant les tests ; ils ne dépendent donc pas d'une connexion à Internet. Les dates des scénarios de demandes et du cache sont contrôlées par les tests.

# Architecture du backend

- `server/index.cjs` : serveur HTTP, routes REST et fichiers statiques.
- `server/catalog.cjs` : classe `CatalogService`, consultation de Planifium, transformation et cache du catalogue.
- `server/plan.cjs` : classe `PlanService`, validation des données, des préalables, des crédits et des horaires.
- `pageweb/planning-rules.js` : règles pures partagées par le navigateur et le serveur.
- `pageweb/script.js` : interface, filtrage du catalogue reçu, échanges REST et persistance locale du profil et du plan.

## API REST

| Méthode | Route | Rôle |
| --- | --- | --- |
| GET | `/api/health` | Indiquer si le serveur répond. |
| GET | `/api/programs/:programId/catalog` | Récupérer le catalogue normalisé d'un programme auprès de Planifium. |
| POST | `/api/plans/validate` | Vérifier un plan de session avant ajout ou export. |

La route de validation reçoit le programme, la session, les sigles planifiés, les cours réussis déclarés, les créneaux sélectionnés, la difficulté et le mode (`add` ou `check`). Elle répond avec `valid: true` en cas de succès, ou `valid: false` et une raison si le plan est non conforme (HTTP 422). Une requête mal formée rend HTTP 400 et une panne du catalogue HTTP 503.

Le serveur ne conserve pas les profils ni les plans individuels : ils restent dans le navigateur via `localStorage`. Le serveur doit avoir accès à Internet pour consulter Planifium. Les demandes encadrées, les horaires indicatifs et leurs limites restent ceux décrits ci-dessus.

# composition de l'équipe et la répartition du travail

- **Nassim Mehnoune**
- **Sarah Furrer**
- **Yi Hang Yu**



# Les outils d'assistance logicielle utilisés, et pour quelles parties

ChatGPT: Utilisé lors de la création du site (vibecode) et pour l'aide en Latex et mermaid.
Github copilot: Utilisé pour commit et aide avec les commandes git.


# Diagramme

[Diagrammes](Diagrammes)
