
```mermaid

graph LR

    student[Personne étudiante - principal]
    supervisor[Personne qui encadre - secondaire]
    org[Labo. / orga. - secondaire]
    sysex[Système institu. - externe]

    subgraph MC [Système visé]
        cu1([CU1 - Consulter son cheminement])
        cu2([CU2 - Rechercher des activités])
        cu3([CU3 - Consulter les alertes et échéances])
        cu4([CU4 - Ajouter une activité au plan])
        cu5([CU5 - Retirer une activité du plan])
        cu6([CU6 - Vérifier la conformité du plan])
        cu7([CU7 - Envoyer une demande])
        cu8([CU8 - Suivre une demande])
        cu9([CU9 - Planifier une session future])
        cu10([CU10 - Gérer une offre])
    end

    student --- cu1
    student --- cu2
    student --- cu3
    student --- cu4
    student --- cu5
    student --- cu7
    student --- cu8
    student --- cu9

    cu7 --- supervisor
    cu8 --- supervisor
    cu10 --- supervisor

    cu7 ---- org
    cu10 ---- org

    cu2 ---- sysex
    cu3 ---- sysex
    cu6 ---- sysex

    cu4 -.->|include| cu6
    cu9 -.->|include| cu6
    cu7 -.->|extend| cu4

```
