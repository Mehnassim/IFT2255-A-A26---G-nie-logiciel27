
# Diagramme de cas d'utilisation

## Mon cheminement

```mermaid
flowchart LR
    student["👩‍🎓 Personne étudiante<br/><b>Acteur principal</b>"]
    system["🏛️ Système institutionnel<br/><b>Acteur externe</b>"]
    supervisor["👤 Superviseur<br/><b>Acteur secondaire</b>"]

    subgraph MC["Mon cheminement"]
        direction TB

        cu1(["CU1 — Consulter son cheminement"])
        cu2(["CU2 — Rechercher des activités"])
        cu3(["CU3 — Consulter les alertes et échéances"])
        cu4(["CU4 — Ajouter une activité au plan"])
        cu5(["CU5 — Retirer une activité du plan"])
        cu6(["CU6 — Vérifier la conformité du plan"])
        cu7(["CU7 — Envoyer une demande au superviseur"])
        cu8(["CU8 — Suivre une demande"])
        cu9(["CU9 — Planifier une session future"])
        cu10(["CU10 — Configurer son profil"])
    end

    student --- cu1
    student --- cu2
    student --- cu3
    student --- cu4
    student --- cu5
    student --- cu7
    student --- cu8
    student --- cu9
    student --- cu10

    system --- cu2
    system --- cu3
    system --- cu6

    supervisor --- cu7
    supervisor --- cu8

    cu4 -.->|include| cu6
    cu9 -.->|include| cu6
    cu7 -.->|extend| cu4

    classDef actor fill:#F4F7FB,stroke:#64748B,stroke-width:2px,color:#1E293B
    classDef usecase fill:#EEF2FF,stroke:#6366F1,stroke-width:1.5px,color:#312E81
    classDef boundary fill:#FFFFFF,stroke:#94A3B8,stroke-width:1.5px,color:#334155

    class student,system,supervisor actor
    class cu1,cu2,cu3,cu4,cu5,cu6,cu7,cu8,cu9,cu10 usecase
    class MC boundary
```

## Acteurs

| Acteur | Rôle |
|---|---|
| Personne étudiante | Principal utilisateur de la plateforme |
| Système institutionnel | Fournit les données, alertes et règles de conformité |
| Superviseur | Reçoit les demandes et communique leur suivi |

## Relations principales

- **Ajouter une activité** inclut automatiquement **Vérifier la conformité du plan**.
- **Planifier une session future** inclut également **Vérifier la conformité du plan**.
- **Envoyer une demande au superviseur** peut étendre le processus d’**Ajout d’une activité**.
