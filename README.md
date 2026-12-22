# La classe des agents

Un mod pour Claude Code : une salle de classe en pixels, à côté de la conversation, qui montre en direct les agents au travail. Claude est le prof ; chaque agent a sa table, son but, sa tâche en cours et sa barre de progression.

*A Claude Code mod that shows your running subagents as a pixel-art classroom. The interface is in French.*

![La classe avec vingt élèves fictifs](apercu.png)

## Installer

Dans une session de Claude Code, au terminal :

```
/plugin install avancee-agents --marketplace electronslover08/classe-agents
```

Réponds `y` pour ajouter la source, puis choisis la portée.

Depuis un shell :

```
claude plugin install avancee-agents --marketplace electronslover08/classe-agents
```

Dans l'application de bureau : `+` à côté de la zone de saisie, Plugins, Add marketplace avec `electronslover08/classe-agents`, puis Add plugin.

## Utiliser

La classe reconnaît les agents dont la description commence par `Agent N : `, où N est un numéro. Elle s'ouvre toute seule quand le premier se met au travail, si la fenêtre est assez large.

- `/avancee` ouvre la classe.
- `/avancee tout` ou `/avancee 3` donne les étapes en texte.
- Un clic sur une table ouvre le cahier de l'agent, avec toutes ses étapes.

Pour que Claude numérote ses agents et que chacun montre sa progression, ajoute ceci au `CLAUDE.md` de ton projet :

> Quand tu lances plusieurs agents, commence la description de chacun par `Agent N : ` et mets ceci dans sa consigne, avec son numéro et le chemin complet du dossier où la session a été ouverte :
>
> Tiens à jour ta fiche `<dossier>/avancement/agentN.json` : `{"nom": "Assemblage", "but": "Monter le tout", "etapes": [{"nom": "Relevé des pièces", "etat": "fait"}, {"nom": "Premier essai", "etat": "encours", "court": "Premier essai"}], "note": ""}`. États : `fait`, `encours`, `afaire`, `bloque`. `but` : 18 caractères au plus. `court` : la tâche en 16 caractères au plus. Une étape finie ne s'efface et ne se renomme jamais.

Sans fiche, la table montre seulement le nom de l'agent et s'il travaille.

## Lire la classe

| Ce qu'on voit | Ce que ça veut dire |
| --- | --- |
| Bras qui bougent, feuille claire | l'agent travaille |
| Petits yeux levés | aucune action depuis deux minutes : il réfléchit ou attend un calcul |
| Yeux rouges, feuille rouge | il est bloqué |
| Yeux fermés, couleurs sombres | il est à l'arrêt |
| ★ fini | toutes ses étapes sont faites |

## Régler

Tout est facultatif et se trouve dans `hooks/reglages.ts`. Pour le modifier, clone ce dépôt et lance `claude --plugin-dir <dossier>`.

- `GROUPES` : range les agents par groupe, avec une couleur et une coiffure par groupe.
- `BUTS` : le but de chaque agent, s'il n'est pas dans sa fiche.
- `DEMO` : `true` montre vingt élèves fictifs, sans lancer d'agent.
- `CPU` : charge du processeur sur le tableau noir. Il faut Python et `psutil` : `python veille_cpu.py avancement/cpu.txt 12` l'écrit pendant 12 heures.
- `PAUSE` : tant que `avancement/PAUSE.txt` existe, le tableau affiche « pause ».

## Ce que le mod lit

Il lit la liste des agents de la session, la description des appels d'outils et les fichiers du dossier `avancement/`. Il n'écrit aucun fichier et n'envoie rien sur le réseau.

Essayé avec Claude Code 2.1.356 dans Windows Terminal.

## Licence

MIT
