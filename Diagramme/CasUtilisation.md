
```mermaid

graph LR

    student[Personne étudiante <br/> principal]
    sysex[Système institu. - externe]

    subgraph MC [Système visé]
        cu1([CU1 - Consulter son cheminement])
        cu2([CU2 - Rechercher des activités])
        cu3([CU3 - Consulter les alertes et échéances])
        cu4([CU4 - Ajouter une activité <br/>au plan])
        cu5([CU5 - Retirer une activité du plan])
        cu6([CU6 - Vérifier la conformité du plan])
        cu7([CU7 - Envoyer une demande<br/>à un superviseur])
        cu8([CU8 - Suivre une demande])
        cu9([CU9 - Planifier une session <br/>future])
        cu10([CU10 - Configurer profil])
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


    cu2 ---- sysex
    cu3 ---- sysex
    cu6 ---- sysex

    cu4 -.->|include| cu6
    cu9 -.->|include| cu6
    cu7 -.->|extend| cu4

```
