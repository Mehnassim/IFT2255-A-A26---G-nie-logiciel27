# Mon cheminement (Conception d'une plateforme de planification d'études)

Réalisé pour le cours IFT2255, `Mon cheminement` nous permet de concevoir un outil qui sert à accompagner l'étudiant dans son choix de cours et dans la planification de son cheminenemet.
Une fois sa planification terminée, l'étudiant peut transmettre cette planification au TGDE ou procéder lui-même à son inscription sur la plateforme de l'établissement.

# État du prototype

Le catalogue regroupe les cours Planifium du programme choisi et les projets et postes de démonstration. Le profil, les cours réussis et les plans par session sont enregistrés automatiquement en JSON dans `localStorage`. Les plans conservent les sigles et les créneaux choisis. Au rechargement, le catalogue fournit les fiches et les crédits. L’export JSON permet de télécharger le plan.

- Automne 2026 est la session de référence B3. Les choix des sessions suivantes portent le statut « Intention ». Un préalable planifié dans une session antérieure peut autoriser une intention et reste distinct d’un cours réussi.
- Le plan signale les cours devenus hors programme. Un ajout refusé pour préalable, doublon, plafond de 18 crédits ou conflit d’horaire laisse le plan sauvegardé intact. Une erreur d’écriture conserve le profil ou le plan précédent.
- Les créneaux de démonstration et les dates du calendrier sont indicatifs. La disponibilité saisonnière vient de Planifium lorsqu’elle est fournie. Les horaires réels par section et les places disponibles ne sont pas intégrés.
- Les demandes de projet sont simulées en mémoire. Pour reproduire T11, la simulation fixe une échéance 14 jours après la création et affiche l’alerte à 7 jours ou moins. Une demande sans réponse devient « Expirée » après l’échéance. Elle disparaît au rechargement.
- L’inscription officielle, l’envoi au TGDE, les réponses des superviseurs, les notifications externes et le stockage serveur décrit en B2 et B4 restent hors prototype. Les segments communs aux chemins du programme sont lus depuis Planifium pour signaler les cours obligatoires du tronc commun. Après effacement du stockage du navigateur, le catalogue peut être rechargé depuis Planifium et les données personnelles sont perdues. L’import d’un export JSON reste à réaliser.

# Vérifier les scénarios B3

Depuis la racine du dépôt avec Node.js 18 ou plus récent :

```sh
node --check pageweb/script.js
node --test tests/phase2.test.cjs
```

Les tests exécutent le script du prototype avec un catalogue et un stockage simulés. Ils couvrent T01 à T19 et une vérification B4 supplémentaire. Les données de `tests/phase2-fixtures.json` fixent notamment le plan à 15 crédits, les dates de la demande et les créneaux du lundi de 8 h à 11 h et de 10 h à 12 h.

Pour un essai en navigateur, démarrez le serveur local ci-dessous, ouvrez la planification en informatique et choisissez **Hiver 2027**. Recherchez et ajoutez **IFT1015**, puis rechargez la page pour retrouver l’intention. Sélectionnez **Automne 2027** et recherchez **IFT1025** pour vérifier le préalable planifié. Le bouton **Modifier le profil** permet de changer le programme ou l’intérêt. L’onglet **Projets** permet de simuler une demande et d’en consulter le suivi.

# Installation

L’application utilise `fetch` pour communiquer avec l’API Planifium. Elle ne doit
pas être ouverte directement avec `file://`, car les navigateurs bloquent les
requêtes vers l’API depuis ce type de page.

1. Télécharger le projet et l’extraire.
2. Ouvrir un terminal dans le dossier du projet.
3. Démarrer un serveur local. Dans PowerShell sous Windows :

   ```powershell
   cd pageweb
   python -m http.server 8000
   ```

   Si le terminal est déjà dans `pageweb`, lancez seulement la deuxième commande. Si Windows reconnaît `py` à la place de `python`, utilisez `py -m http.server 8000`.

   Sous macOS ou Linux :

   ```bash
   cd pageweb
   python3 -m http.server 8000
   ```

4. Ouvrir [http://localhost:8000](http://localhost:8000) dans le navigateur.

Pour arrêter le serveur, retourner au terminal et appuyer sur `Ctrl+C`.



# composition de l'équipe et la répartition du travail

- **Nassim Mehnoune**
- **Sarah Furrer**
- **Yi Hang Yu**



# Les outils d'assistance logicielle utilisés, et pour quelles parties

ChatGPT: Utilisé lors de la création du site (vibecode) et pour l'aide en Latex et mermaid.
Github copilot: Utilisé pour commit et aide avec les commandes git.


# Diagramme

[Diagrammes](Diagrammes)
