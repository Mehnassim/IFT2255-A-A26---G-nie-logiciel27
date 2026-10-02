
```mermaid

    swimlane-beta TD
        subgraph Étudiant
            choisire[Choisir activité]
        end
        subgraph Système
            contrainte[Vérification contrainte]
            possible{Ajout possible?}
            pass[Ajout au plan]
            fail[Affiche contrainte]
            fin[fin]
        end
        subgraph Acteurs externes
        end
        choisire --> contrainte --> possible
        possible -->|Non| fail --> fin
        possible -->|Oui| pass --> fin

```
