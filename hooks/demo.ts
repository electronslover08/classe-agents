// Vingt élèves fictifs pour voir la classe pleine : aucun agent n'est lancé, aucun modèle n'est appelé, aucune fiche n'est lue.
import type { Activites, Agent, Etape } from '../types'
import type { Groupe } from './reglages'

export const GROUPES_DEMO: Groupe[] = [
  { titre: 'Construction', court: 'Constr.', numeros: [1, 2, 3, 4] },
  { titre: 'Dessin', court: 'Dessin', numeros: [5, 6, 7, 8] },
  { titre: 'Essais', court: 'Essais', numeros: [9, 10, 11, 12] },
  { titre: 'Livrets', court: 'Livrets', numeros: [13, 14, 15, 16] },
  { titre: 'Livraison', court: 'Envoi', numeros: [17, 18, 19, 20] },
]

export const BUTS_DEMO: Record<number, string> = {
  1: 'Poser le socle', 2: 'Monter les modules', 3: 'Relier les données', 4: 'Régler l’horloge',
  5: 'Trouver le style', 6: 'Choisir la palette', 7: 'Donner du rythme', 8: 'Tracer 20 icônes',
  9: 'Tester chaque bloc', 10: 'Jouer en entier', 11: 'Trouver les freins', 12: 'Tout faire planter',
  13: 'Guider le lecteur', 14: 'Montrer un usage', 15: 'Passer en anglais', 16: 'Dire ce qui change',
  17: 'Tout emballer', 18: 'Poser en 1 clic', 19: 'Mettre en vitrine', 20: 'Ne rien perdre',
}

// Nom, puis ses étapes en mots clés (16 lettres au plus) ; le numéro est le rang dans la liste
const ELEVES: [string, string][] = [
  ['Fondations', 'Lire le plan,Dossiers,Socle commun,Branchements,Nettoyage,Relecture'],
  ['Charpente', 'Lire le plan,Modules,Liaisons,Cas limites,Mesures,Relecture'],
  ['Plomberie', 'Lire le plan,Entrées,Sorties,Fuites mémoire,Débit,Relecture'],
  ['Électricité', 'Lire le plan,Horloge,Signaux,Coupures,Reprise,Relecture'],
  ['Croquis', 'Références,Premier jet,Proportions,Encrage,Export'],
  ['Couleurs', 'Références,Palette,Contrastes,Mode sombre,Export'],
  ['Animations', 'Références,Images clés,Rythme,Fluidité,Export'],
  ['Icônes', 'Références,Grille,Vingt tracés,Petites tailles,Export'],
  ['Unitaires', 'Inventaire,Cas simples,Cas limites,Erreurs,Bilan'],
  ['Vrai jeu', 'Inventaire,Scénario court,Scénario long,Captures,Bilan'],
  ['Vitesse', 'Inventaire,Mesure de base,Points chauds,Seconde mesure,Bilan'],
  ['Casse-tout', 'Inventaire,Fichiers vides,Textes géants,Coupure réseau,Bilan'],
  ['Mode d’emploi', 'Sommaire,Installation,Premiers pas,Dépannage,Relecture'],
  ['Exemples', 'Sommaire,Exemple court,Exemple complet,Captures,Relecture'],
  ['Traduction', 'Sommaire,Glossaire,Anglais,Allemand,Relecture'],
  ['Patchnote', 'Sommaire,Ajouts,Corrections,Retraits,Relecture'],
  ['Paquet', 'Version,Compilation,Allègement,Signature,Envoi'],
  ['Installeur', 'Version,Raccourcis,Mise à jour,Désinstallation,Envoi'],
  ['Site', 'Version,Page d’accueil,Images,Liens morts,Envoi'],
  ['Sauvegardes', 'Version,Copie locale,Copie distante,Restauration,Envoi'],
]
// Pour voir toutes les humeurs ; les autres travaillent
const [ENDORMIS, BLOQUES, REVEURS, FINIS] = [[7, 18], [12], [4, 11, 15], [5, 16]]
const TOUR_MS = 15 * 60 * 1000

// La classe à l'instant `heure`, `ecoule` ms après l'ouverture : chacun finit une étape toutes les 1 à 4 minutes, et tout recommence au bout d'un quart d'heure
export function classeFictive(heure: number, ecoule: number): { agents: Agent[]; activites: Activites } {
  const activites: Activites = {}
  const agents = ELEVES.map(([nom, liste], i): Agent => {
    const num = i + 1
    const noms = liste.split(',')
    const fige = ENDORMIS.includes(num) || BLOQUES.includes(num)
    const pas = fige ? 0 : Math.floor((ecoule % TOUR_MS) / (60000 + ((i * 37) % 11) * 18000))
    const faits = FINIS.includes(num) ? noms.length : Math.min(noms.length, 1 + ((i * 7) % 3) + pas)
    const etapes = noms.map((n, k): Etape => ({
      nom: n,
      etat: k < faits ? 'fait' : k > faits ? 'afaire' : BLOQUES.includes(num) ? 'bloque' : 'encours',
      ...(k === faits ? { court: n } : {}),
    }))
    const id = `fictif-${num}`
    const age = REVEURS.includes(num) ? 180000 : (i % 5) * 1000
    activites[id] = { texte: noms[Math.min(faits, noms.length - 1)] ?? nom, heure: heure - age, nb: 1 }
    return { num, nom, etapes, note: '', statut: ENDORMIS.includes(num) || faits === noms.length ? 'completed' : 'running', id }
  })
  return { agents, activites }
}
