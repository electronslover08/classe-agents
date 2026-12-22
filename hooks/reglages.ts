// Tous les réglages sont ici, et tous sont facultatifs : sans rien changer, la classe suit les agents de la session.

import { BUTS_DEMO, GROUPES_DEMO } from './demo'

// true : vingt élèves fictifs (demo.ts) à la place des vrais agents, pour regarder la classe sans rien lancer
export const DEMO: boolean = false

// Dossier des fiches, avec des barres obliques ; '' : celui où la session a été ouverte
export const RACINE = ''

// Numéro montré = numéro d'origine moins DECALAGE (0 : le même)
export const DECALAGE = 0

// Un groupe donne à ses agents leur couleur, leur coiffure et leur rangée. court : 7 lettres au plus.
// Exemple : { titre: 'Construction', court: 'Constr.', numeros: [1, 2] }. Sans aucun groupe, chaque agent a sa propre allure.
// Un agent « Agent N : ... » lancé sans être rangé ici arrive tout seul dans « Autres ».
export type Groupe = { titre: string; court: string; numeros: number[] }
export const GROUPES: Groupe[] = DEMO ? GROUPES_DEMO : []

// Le but de chaque agent, 18 lettres au plus, par exemple { 1: 'Écrire le code' } ; sinon, c'est le « but » de sa fiche
export const BUTS: Record<number, string> = DEMO ? BUTS_DEMO : {}

// La fiche que chaque agent tient à jour, dans le dossier ci-dessus
export const fiche = (num: number): string => `avancement/agent${num}.json`

// Facultatifs, '' pour s'en passer.
// CPU : texte qui finit par « occupé N % », écrit par veille_cpu.py. ETAT : JSON dont « message » va sur le tableau noir. PAUSE : fichier présent = pause.
export const CPU = 'avancement/cpu.txt'
export const ETAT = ''
export const PAUSE = 'avancement/PAUSE.txt'
