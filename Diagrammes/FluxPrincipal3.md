Flux 1 — Traiter la réponse à une demande
```mermaid

    swimlane-beta TD

        subgraph Système
        envoie[Envoyer demande]
        offert[État activité offert]
        refuser[État activité refusé]
        notifier[Notifier l'étudiant]
        end
        subgraph Superviseur
        dem[Voir demande]
        conf{Confirmer activité}
        
        end
        envoie --> dem --> conf -->|oui| offert --> notifier
        conf -->|non| refuser --> notifier

```