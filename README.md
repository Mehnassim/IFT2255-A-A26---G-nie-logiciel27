# Mon cheminement — IFT2255

Application web de planification d'études. Elle accompagne l'étudiant dans son choix de cours et son cheminement futur ; elle n'effectue aucune inscription officielle et ne réserve aucune place.

## Installation et exécution

### Avec Docker (recommandé pour la remise)

Il faut seulement Docker en cours d'exécution. À la racine du dépôt, construire l'image :

```sh
docker build -t mon-cheminement .
```

Démarrer l'application avec un volume local pour conserver la base SQLite :

```sh
docker run --rm -p 127.0.0.1:8000:8000 -v mon-cheminement-data:/app/data mon-cheminement
```

Ouvrir [http://localhost:8000](http://localhost:8000). Arrêter le conteneur avec `Ctrl+C`. Réutiliser la même commande et le même navigateur pour retrouver son profil, ses plans et ses demandes.

Exécuter tous les tests dans un conteneur distinct :

```sh
docker run --rm mon-cheminement python -m tests.run_tests
```

Le conteneur de tests utilise une base temporaire, pas les données personnelles. L'image contient Python, FastAPI, SQLite (module standard Python) et Node.js uniquement pour exécuter les tests du frontend. Il n'est pas nécessaire d'installer ces outils sur le poste.

### Sans Docker

Il faut Python 3.10 ou plus récent. Node.js 18 ou plus récent est nécessaire uniquement pour les tests du frontend (pas pour démarrer l'application).

Depuis la racine du dépôt, créer un environnement de développement isolé :

```sh
python -m venv .venv
```

Sous Windows PowerShell, installer les dépendances puis démarrer :

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m server.main
```

Sous macOS / Linux :

```sh
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m server.main
```

Ouvrir [http://localhost:8000](http://localhost:8000). Lancer les tests avec le même interpréteur Python : `python -m tests.run_tests` (après activation de l'environnement virtuel). Les scripts npm restent disponibles comme alias si l'environnement Python est actif.

### Configuration

Aucune variable d'environnement ni aucun fichier `.env` n'est obligatoire.

| Variable | Valeur par défaut hors Docker | Valeur dans Docker |
| --- | --- | --- |
| `HOST` | `127.0.0.1` | `0.0.0.0` |
| `PORT` | `8000` | `8000` |
| `DATABASE_PATH` | `data/mon-cheminement.sqlite3` | `/app/data/mon-cheminement.sqlite3` |

Le serveur doit pouvoir accéder à Internet pour interroger Planifium. Les tests utilisent des données simulées et n'ont pas besoin de ce service.

## Six cas d'utilisation implantés

1. **Rechercher un cours et consulter son détail (imposé).** Choisir un programme, continuer jusqu'au planificateur, rechercher un sigle ou un nom. Les fiches montrent les crédits et préalables ; une recherche sans résultat ou une panne est signalée.
2. **Ajouter un cours à une session avec validation (imposé).** Choisir une session future, puis ajouter un cours admissible. Les préalables manquants, doublons, cours indisponibles, conflits et dépassements de crédits sont refusés.
3. **CU4 — Vérifier la conformité du plan.** Dans les détails de la session, cliquer sur « Vérifier la conformité du plan ». Le serveur confirme la conformité ou indique une raison de refus. Le plan est également vérifié avant l'export.
4. **CU5 — Retirer une activité du plan.** Cliquer sur la croix à côté d'un cours prévu dans une session future. Un retrait absent ou dans la session de référence fermée est refusé ; un plan n'est modifié qu'après sauvegarde réussie.
5. **CU1 — Configurer son profil.** Choisir son programme, son intérêt, les cours réussis et les préférences de charge et de sessions. Les choix sont sauvegardés dans SQLite et retrouvés au rechargement. Un changement de programme peut signaler un cours hors du programme sans le supprimer.
6. **CU8 — Consulter les alertes et échéances.** Ouvrir « Alertes et échéances ». Les dates calendaires sont indicatives. Une demande de projet simulée déclenche un rappel à sept jours ou moins de son échéance et devient expirée après celle-ci. Une demande est conservée au rechargement.

## Architecture

Pile validée : Python + FastAPI, frontend HTML/CSS/JavaScript, SQLite, Docker.

- `server/main.py` : routes REST FastAPI et service du frontend.
- `server/catalog.py` : classe `CatalogService`, consultation de Planifium, transformation et cache en mémoire de cinq minutes.
- `server/plan.py` : classe `PlanService`, règles de planification (préalables, crédits, horaires, doublons et disponibilité).
- `server/state.py` : classe `StateService`, vérification des modifications de plan et coordination de la persistance.
- `server/database.py` : classe `Database`, création du schéma SQLite et sauvegarde transactionnelle.
- `pageweb/script.js` : interface, filtrage du catalogue, appels REST, prévalidation et export JSON.
- `pageweb/planning-rules.js` : règles de prévalidation rapides du navigateur ; le serveur Python vérifie indépendamment les ajouts et les modifications de créneaux.

### API REST

| Méthode | Route | Rôle |
| --- | --- | --- |
| GET | `/api/health` | Vérifier que le serveur répond. |
| GET | `/api/programs/:programId/catalog` | Récupérer le catalogue normalisé du programme depuis Planifium. |
| POST | `/api/plans/validate` | Vérifier un plan selon le catalogue du serveur. |
| GET | `/api/state` | Lire le profil, les plans, les demandes et la révision. |
| PUT | `/api/state` | Sauvegarder les données validées dans SQLite. |
| POST | `/api/state/import` | Migrer une ancienne sauvegarde du navigateur, une seule fois par profil vierge. |
| DELETE | `/api/state` | Réinitialiser le profil local. |

La route de validation rend `valid: true` si conforme, sinon `valid: false` avec une raison. Les sauvegardes comparent un numéro de révision pour éviter d'écraser un plan modifié dans un autre onglet. Un refus de validation rend HTTP 422, une requête mal formée HTTP 400, une révision périmée HTTP 409, une indisponibilité HTTP 503.

### Modèle de données SQLite

| Table | Données conservées |
| --- | --- |
| `profiles` | Programme, intérêt, session, préférences, révision |
| `planned_courses` | Sigle, session, ordre du cours planifié |
| `completed_courses` | Cours réussis déclarés |
| `selected_schedules` | Créneaux choisis associés aux sigles |
| `project_requests` | Demandes simulées et leurs dates |

Un identifiant aléatoire dans un cookie HTTP-only relie le navigateur à son profil local. Il n'y a pas d'authentification institutionnelle ni de compte synchronisé. Le navigateur n'enregistre plus ses plans dans localStorage. Une ancienne sauvegarde est migrée au premier lancement avec un profil vierge et n'est supprimée du navigateur qu'après succès.

Une sauvegarde met à jour les tables concernées au sein d'une transaction SQLite ; une erreur laisse le plan précédent intact. Le volume Docker conserve les données au-delà de la durée de vie du conteneur. Effacer le cookie empêche de retrouver automatiquement le profil, même si la base existe.

## Limites connues et écarts à reporter

- Automne 2026 reste la session de référence fermée définie dans B3. Les sessions futures sont des intentions et non des inscriptions.
- Le catalogue Planifium est mis en cache en mémoire. Les projets, postes, créneaux de démonstration et dates calendaires restent indicatifs, en l'absence d'horaires réels de sections et de places disponibles.
- Les demandes de projet sont simulées avec une échéance de 14 jours et un rappel à 7 jours ; elles sont désormais conservées dans SQLite. Aucun message n'est envoyé à un superviseur et aucune réponse réelle n'est reçue.
- La planification, le profil et les demandes sont maintenant stockés en SQLite plutôt que dans localStorage / en mémoire ; les anciennes sauvegardes sont migrables.
- L'appel Planifium et la validation sont déplacés vers FastAPI. Le navigateur conserve un contrôle immédiat de l'interface, mais une modification d'ajout ou de créneau doit aussi passer le contrôle serveur.
- Un retrait en session future reste possible et peut rendre un cours ultérieur non conforme ; la validation le signale. La session de référence est fermée. Les dates d'inscription officielles ne sont pas vérifiées car il s'agit d'intentions de planification.
- L'export du plan en JSON ne constitue pas un transfert automatique au TGDE. L'import d'un fichier JSON exporté reste hors périmètre ; la migration automatique de localStorage est distincte.
- La numérotation des cas au choix suit la validation technique de la phase 3. Les cas CU4 (conformité), CU5 (retrait), CU1 (profil) et CU8 (alertes) correspondent respectivement aux cas CU6, CU5, CU10 et CU3 de la phase 2.

## Tests automatisés

La commande `python -m tests.run_tests` lance les 48 tests. Pour exécuter une seule phase, utiliser la commande correspondante.

| Phase | Fichiers | Commande |
| --- | --- | --- |
| Phase 2 — 19 cas de B3 (T01 à T19) | `tests/phase2.test.cjs` | `python -m tests.run_tests --phase 2` |
| Phase 3 — 29 tests supplémentaires | `tests/phase3.test.cjs` (15) et `tests/test_backend.py` (14) | `python -m tests.run_tests --phase 3` |

Les tests utilisent un serveur FastAPI de test, une base SQLite temporaire et un catalogue Planifium simulé. T10 et T13 vérifient la conservation en SQLite. T11 et T12 utilisent des dates injectées.

## Équipe

- **Nassim Mehnoune**
- **Sarah Furrer**
- **Yi Hang Yu**

## Outils d'assistance logicielle

ChatGPT : aide à la création du frontend, au développement et à la migration du backend FastAPI / SQLite, à Docker, aux tests et à LaTeX / Mermaid. GitHub Copilot : aide aux commandes Git et aux commits.

## Diagrammes

Les sources modifiables avec Draw.io et leurs images sont dans [Diagrammes/Phase3](Diagrammes/Phase3). Les [diagrammes des phases précédentes](Diagrammes) sont conservés.

| Diagramme | Source Draw.io | Image |
| --- | --- | --- |
| B1 – Composants du serveur | [Source](Diagrammes/Phase3/B1-Composants.drawio) | [PNG](Diagrammes/Phase3/B1-Composants.png) |
| B2 – Classes et données du domaine | [Source](Diagrammes/Phase3/B2-Classes.drawio) | [PNG](Diagrammes/Phase3/B2-Classes.png) |
| D3.1 – Chercher un cours et voir son détail | [Source](Diagrammes/Phase3/D3-1-Recherche.drawio) | [PNG](Diagrammes/Phase3/D3-1-Recherche.png) |
| D3.2 – Ajouter un cours à une session | [Source](Diagrammes/Phase3/D3-2-Ajout.drawio) | [PNG](Diagrammes/Phase3/D3-2-Ajout.png) |
| D3.3 – Retirer une activité du plan | [Source](Diagrammes/Phase3/D3-3-Retrait.drawio) | [PNG](Diagrammes/Phase3/D3-3-Retrait.png) |
