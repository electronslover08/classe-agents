// court : la même étape en trois mots, écrite par l'agent, facultative
export type Etape = { nom: string; etat: 'fait' | 'encours' | 'afaire' | 'bloque'; court?: string }
export type Agent = {
  num: number
  nom: string
  // son but en quelques mots, écrit dans sa fiche, facultatif
  but?: string
  etapes: Etape[]
  note: string
  // running, completed... d'après Claude Code ; '' si l'agent n'est pas dans cette session
  statut: string
  id: string
}
export type Tableau = {
  agents: Agent[]
  cpu: number | null
  serveur: string
  // avancement/PAUSE.txt existe : aucun gros calcul n'est lancé
  pause: boolean
  heure: number
}
export type Activites = Record<string, { texte: string; heure: number; nb: number }>
// Étapes finies déjà vues, par numéro d'agent : elles ne disparaissent plus du panneau
export type Finies = Record<string, string[]>
export type Ouvert = { num: number }

declare module 'claude-code' {
  interface PluginState {
    'avancee-agents': { tableau: Shaped<Tableau>; activites: Shaped<Activites>; finies: Shaped<Finies>; ouvert: Shaped<Ouvert> }
  }
}
