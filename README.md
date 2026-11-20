# Mon cheminement (Conception d'une plateforme de planification d'études)

Réalisé pour le cours IFT2255, `Mon cheminement` nous permet de concevoir un outil qui sert à accompagner l'étudiant dans son choix de cours et dans la planification de son cheminenemet.
Une fois sa planification terminée, l'étudiant peut transmettre cette planification au TGDE ou procéder lui-même à son inscription sur la plateforme de l'établissement.

# État d'avancement

Le prototype présent dans le dossier sert à rendre nos décisions de conception observables et discutables:

- Configuration du profil d'un étudiant avec ses intérêts.
- Planification d'activités pour une session;
- Définition des exigences du programme (Avertissement lorsq'un préalable est manquant)..
- Planification à plusieurs sessions.

Ce qui est simulé par le prototype présent:

- Disponibilité réelle des places.
- Réponses des personnes qui encadrent ou des organisations
- Le système officiel d'inscription.

Ce qui reste à faire:

- Suivi d'une demande
- Exportation et restauration d'un état de planification.
- Traitement de réponse à titre indicatif


# Installation

L’application utilise `fetch` pour communiquer avec l’API Planifium. Elle ne doit
pas être ouverte directement avec `file://`, car les navigateurs bloquent les
requêtes vers l’API depuis ce type de page.

1. Télécharger le projet et l’extraire.
2. Ouvrir un terminal dans le dossier du projet.
3. Démarrer un serveur local :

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

[Diagramme](Diagramme)
