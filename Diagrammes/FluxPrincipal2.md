
```mermaid

    swimlane-beta TD
        subgraph Étudiant
            choisire[Choisir activité supervisé]
            demande[Envoyer une demande]
        end
        subgraph Système
            contrainte[Vérification contrainte]
            possible{Ajout possible?}
            pass[Envoyer demande]
            fail[Affiche contrainte]
            attente[Marquer en attente]
            fin[fin]
            finEchec[fin échec]
        end
        subgraph Superviseur
        recevoir[Recevoir demande]
        end
        choisire --> demande --> contrainte --> possible
        possible -->|Non| fail --> finEchec
        possible -->|Oui| pass --> recevoir --> attente --> fin

```