import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import {
  BOIS, BOIS_CLAIR, BOIS_POLI, BOIS_SOMBRE, BULLE, CRAIE, CRAIE_PALE, CREME, ENCRE, LARGEUR_ASSIS, MUR, SOL, TABLEAU, assis, barreFine, cases, coupe, eleve, fenetre,
  melange, motsCles, plan, rangees, suites, teinteDe,
} from './classe'
import type { Humeur, Image } from './classe'
import { classeFictive } from './demo'
import { BUTS, CPU, DECALAGE, DEMO, ETAT, GROUPES, PAUSE, RACINE, fiche } from './reglages'
import type { Groupe } from './reglages'
import type { Activites, Agent, Etape, Finies, Ouvert, Tableau } from '../types'

const PANNEAU = 'avancee-agents'
const TITRE = 'La classe de Claude'
const OUVRE = { id: PANNEAU, title: TITRE, columns: 116, backgroundColor: SOL }
// Ce que fait Claude lui-même, rangé à côté des actions des agents
const PROF = 'prof'
const PERIODE_MS = 1000
// Numéro montré à l'écran ; les fiches et les descriptions des agents gardent leur numéro d'origine.
export const montre = (num: number): number => num - DECALAGE
// « agents 24 à 27 » dans le texte d'un agent devient « agents 14 à 17 »
export const renumerote = (texte: string, decalage = DECALAGE): string =>
  texte.replace(/\bagents? \d+(?:(?:, | et | ou | à |\/)\d+)*/gi, suite =>
    suite.replace(/\d+/g, n => String(Number(n) > decalage ? Number(n) - decalage : Number(n))),
  )
const AUTRES: Groupe = { titre: 'Autres', court: 'Autres', numeros: [] }
const rangDe = (num: number): number => {
  const rang = GROUPES.findIndex(g => g.numeros.includes(num))
  return rang < 0 ? GROUPES.length : rang
}
const groupeDe = (num: number): Groupe => GROUPES[rangDe(num)] ?? AUTRES
// Sans aucun groupe, chaque agent a sa couleur et sa coiffure, et son état s'écrit à la place du groupe
const SANS_GROUPE = GROUPES.length === 0
const allureDe = (num: number): number => (SANS_GROUPE ? (num + 7) % 8 : rangDe(num))
const LEGENDES = { actif: 'Actif', pense: 'Pense', arrete: 'Arrêt', bloque: 'Bloqué' } as const

const VIDE: Tableau = { agents: [], cpu: null, serveur: '', pause: false, heure: 0 }
const tableau = atom({ plugin: 'avancee-agents', key: 'tableau' } as const, VIDE, { shape: 'tableau-4' })
const activites = atom({ plugin: 'avancee-agents', key: 'activites' } as const, {} as Activites, {
  shape: 'activites-2',
})
const finies = atom({ plugin: 'avancee-agents', key: 'finies' } as const, {} as Finies, { shape: 'finies-1' })
// Agent dont la liste des étapes est dépliée ; 0 : aucun
const ouvert = atom({ plugin: 'avancee-agents', key: 'ouvert' } as const, { num: 0 } as Ouvert, { shape: 'ouvert-1' })

const ETATS = ['fait', 'encours', 'afaire', 'bloque']

// Fichier avancement/agentN.json, tenu par l'agent : { nom, but, etapes: [{ nom, etat, court }], note }
export function lisAgent(num: number, texte: string): Agent {
  const d = JSON.parse(texte) as { nom?: unknown; but?: unknown; etapes?: unknown; note?: unknown }
  const etapes: Etape[] = (Array.isArray(d.etapes) ? d.etapes : []).map(x => {
    const { nom, etat, court } = x as { nom?: unknown; etat?: unknown; court?: unknown }
    const etape: Etape = { nom: String(nom ?? '?'), etat: ETATS.includes(String(etat)) ? (etat as Etape['etat']) : 'afaire' }
    return typeof court === 'string' && court !== '' ? { ...etape, court } : etape
  })
  const agent: Agent = { num, nom: String(d.nom ?? ''), etapes, note: String(d.note ?? ''), statut: '', id: '' }
  return typeof d.but === 'string' && d.but !== '' ? { ...agent, but: d.but } : agent
}

// Une étape finie reste comptée, même si l'agent l'efface de son fichier.
export function gardeFinies(etapes: Etape[], vues: string[]): Etape[] {
  const noms = new Set(etapes.map(x => x.nom))
  return [...vues.filter(n => !noms.has(n)).map(nom => ({ nom, etat: 'fait' as const })), ...etapes]
}

const MARQUES = { fait: '✔', encours: '▶', afaire: '·', bloque: '✖' }

export function liste(agents: Agent[]): string {
  return agents
    .map(a => {
      const faits = a.etapes.filter(x => x.etat === 'fait').length
      return [`${montre(a.num)} ${a.nom} : ${faits}/${a.etapes.length}`, ...a.etapes.map(x => `  ${MARQUES[x.etat]} ${x.nom}`)].join('\n')
    })
    .join('\n\n')
}

// Dernière mesure écrite par veille_cpu.py : « occupé 24 % »
export function lisCpu(texte: string): number | null {
  const tous = [...texte.matchAll(/occupé (\d+) %/g)]
  const dernier = tous[tous.length - 1]
  return dernier ? Number(dernier[1]) : null
}

// Un fichier qui n'a pas changé n'est pas relu : un relevé par seconde ne coûte presque rien.
const lus = new Map<string, { mtimeMs: number; size: number; texte: string }>()

// Dossier où la session a été ouverte : un simple chemin relatif suivrait les changements de dossier de Claude
let dossier = RACINE

async function lisFichier($: EngineInterface, relatif: string, vieuxMs?: number): Promise<string | null> {
  if (relatif === '') return null
  const chemin = /^([A-Za-z]:)?[\\/]/.test(relatif) ? relatif : `${dossier}/${relatif}`
  try {
    const info = await $.fs.stat(chemin)
    if (vieuxMs !== undefined && (await $.clock.now()) - info.mtimeMs > vieuxMs) return null
    const deja = lus.get(chemin)
    if (deja !== undefined && deja.mtimeMs === info.mtimeMs && deja.size === info.size) return deja.texte
    const texte = await $.fs.read(chemin, { offset: Math.max(0, info.size - 65536), length: 65536 })
    lus.set(chemin, { mtimeMs: info.mtimeMs, size: info.size, texte })
    return texte
  } catch {
    return null // fichier absent : le panneau affiche « pas d'information »
  }
}

// La démo part du début à chaque chargement du mod
let debutDemo = 0
// La classe s'ouvre d'elle-même une seule fois, au premier agent numéroté qui travaille
let dejaOuverte = false

async function releve($: EngineInterface): Promise<void> {
  if (DEMO) {
    const heure = await $.clock.now()
    if (debutDemo === 0) debutDemo = heure
    const fictive = classeFictive(heure, heure - debutDemo)
    await update($, activites, tous => ({ ...tous, ...fictive.activites }))
    await update($, tableau, () => ({ agents: fictive.agents, cpu: null, serveur: '', pause: false, heure }))
    return
  }
  const connus = (await $.agent.list()).flatMap(a => {
    const m = /^Agent (\d+)\b\s*:?\s*(.*)/.exec(a.description)
    return m ? [{ num: Number(m[1]), role: m[2] ?? '', status: a.status, id: a.id }] : []
  })
  if (!dejaOuverte && connus.some(a => a.status === 'running')) {
    dejaOuverte = true
    void $.ui.open(OUVRE)
  }
  const numeros = [...new Set([...GROUPES.flatMap(g => g.numeros), ...connus.map(a => a.num)])].sort((a, b) => a - b)
  const vues = await read($, finies)
  const avant = await read($, tableau)
  const nouvelles: Finies = {}
  const agents = await Promise.all(
    numeros.map(async (num): Promise<Agent> => {
      const siens = connus.filter(a => a.num === num)
      const lui = siens.find(a => a.status === 'running') ?? siens[siens.length - 1]
      const present = { statut: lui?.status ?? '', id: lui?.id ?? '' }
      const texte = await lisFichier($, fiche(num))
      if (texte === null) return { num, nom: lui?.role ?? '', etapes: [], note: "pas d'information", ...present }
      try {
        const agent = lisAgent(num, texte)
        const etapes = gardeFinies(agent.etapes, vues[num] ?? [])
        nouvelles[num] = etapes.filter(x => x.etat === 'fait').map(x => x.nom)
        return {
          ...agent, nom: renumerote(agent.nom), note: renumerote(agent.note),
          etapes: etapes.map(x => ({ ...x, nom: renumerote(x.nom), ...(x.court === undefined ? {} : { court: renumerote(x.court) }) })),
          ...present,
        }
      } catch {
        // Lue pendant que l'agent l'écrit : on garde la précédente jusqu'au relevé suivant
        const deja = avant.agents.find(a => a.num === num)
        return { ...(deja ?? { num, nom: lui?.role ?? '', etapes: [], note: 'fiche illisible' }), ...present }
      }
    }),
  )
  if (Object.entries(nouvelles).some(([n, l]) => l.join('|') !== (vues[n] ?? []).join('|'))) {
    await update($, finies, deja => ({ ...deja, ...nouvelles }))
  }
  const [mesure, etat, pause] = await Promise.all([lisFichier($, CPU, 30000), lisFichier($, ETAT), lisFichier($, PAUSE)])
  let serveur = ''
  if (etat !== null) {
    try {
      serveur = String((JSON.parse(etat) as { message?: unknown }).message ?? '')
    } catch {
      serveur = avant.serveur
    }
  }
  const heure = await $.clock.now()
  const cpu = mesure === null ? null : (lisCpu(mesure) ?? avant.cpu)
  await update($, tableau, () => ({ agents, cpu, serveur, pause: pause !== null, heure }))
}

// Un relevé à la fois : si le précédent traîne, celui-ci saute son tour.
let enCours = false
async function bat($: EngineInterface): Promise<void> {
  if (enCours) return
  enCours = true
  try {
    await releve($)
  } finally {
    enCours = false
  }
}

export type Vue = { faits: number; total: number; etat: 'actif' | 'pense' | 'arrete' | 'bloque'; marque: string; etape: string; direct: string; age: string }

// Ce que le panneau dit d'un agent : son état, son étape, sa dernière action
export function vue(a: Agent, fait: Activites[string] | undefined, heure: number): Vue {
  const de = (etat: Etape['etat']) => a.etapes.filter(x => x.etat === etat)
  const faits = de('fait').length
  const [courante, bloquee, suite] = [de('encours')[0], de('bloque')[0], de('afaire')[0]]
  const age = fait === undefined ? 0 : heure - fait.heure
  const enMarche = a.statut === 'running'
  const pense = fait === undefined || age > 120000
  return {
    faits,
    total: a.etapes.length,
    etat: !enMarche ? 'arrete' : courante === undefined && bloquee !== undefined ? 'bloque' : pense ? 'pense' : 'actif',
    marque: courante ? '▶' : bloquee ? '✖' : suite ? '·' : '✔',
    etape: courante?.nom ?? (bloquee ? `Bloqué : ${bloquee.nom}` : suite ? `Ensuite : ${suite.nom}` : a.note),
    direct: !enMarche ? (a.statut === '' ? 'pas lancé' : 'en pause') : pense ? 'réfléchit ou attend un calcul' : (fait?.texte ?? ''),
    age: enMarche && fait !== undefined ? depuis(age) : '',
  }
}

// Heure du PC, pour voir d'un coup d'oeil que le panneau vit.
export function horloge(ms: number): string {
  const d = new Date(ms)
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':')
}

export function depuis(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000))
  if (s < 60) return `${s} s`
  if (s < 3600) return `${Math.floor(s / 60)} min`
  return `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`
}

// Le groupe est déjà écrit à côté : « Compact : ROM » devient « ROM »
export const nomCourt = (nom: string): string => {
  const debut = GROUPES.flatMap(g => [g.titre, g.court]).find(x => nom.startsWith(`${x} : `))
  const reste = debut === undefined ? nom : nom.slice(debut.length + 3)
  return reste.charAt(0).toUpperCase() + reste.slice(1)
}

// Un élève ne change que d'humeur et de bras : son dessin encodé est gardé d'une seconde à l'autre
type Encode = { columns: number; rows: number; cells: string }
const encodes = new Map<string, Encode>()
function encode(cle: string, image: () => Image, fond: string): Encode {
  const deja = encodes.get(cle)
  if (deja !== undefined) return deja
  const points = image()
  const neuf = { columns: (points[0]?.length ?? 4) / 4, rows: points.length / 8, cells: cases(points, fond) }
  // '' : un dessin qui change sans cesse, la fenêtre, n'est pas gardé
  if (cle !== '') encodes.set(cle, neuf)
  return neuf
}

// Range des mots par lignes de `large` caractères au plus, un espace entre deux ; rend les rangs des mots de chaque ligne
export function parLignes(mots: string[], large: number): number[][] {
  const lignes: number[][] = []
  let reste = -1
  mots.forEach((mot, i) => {
    if (reste >= mot.length + 1) {
      lignes[lignes.length - 1]?.push(i)
      reste -= mot.length + 1
    } else {
      lignes.push([i])
      reste = large - mot.length
    }
  })
  return lignes
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    if (RACINE === '') dossier = e.cwd.replaceAll('\\', '/').replace(/\/+$/, '')
    await $.command.register({ name: 'avancee', description: "La classe : l'avancée de chaque agent ; « tout » ou un numéro donne la liste des étapes" })
    void bat($)
    $.clock.every(PERIODE_MS, () => bat($))
    if (DEMO) void $.ui.open(OUVRE)

    return next(e)
  })

  on('command.run', { command: 'avancee' }, async ($, e) => {
    await releve($)
    const demande = e.args.trim()
    if (demande !== '') {
      const { agents } = await read($, tableau)
      const choisis = agents.filter(a => demande === 'tout' || demande === String(montre(a.num)))
      return { text: choisis.length > 0 ? liste(choisis) : 'Tape /avancee, /avancee tout, ou /avancee suivi du numéro d’un agent.' }
    }
    const { isPlaced } = await $.ui.open(OUVRE)

    return { text: isPlaced ? "La classe est ouverte." : "La classe attend une fenêtre plus large." }
  })

  // Ce que chaque agent fait à l'instant : la description de son dernier appel d'outil.
  on('tool.call', async ($, e, next) => {
    const qui = e.agentId ?? PROF
    const { description } = e as { description?: unknown }
    const brut = typeof description === 'string' && description !== '' ? description : `utilise ${e.tool}`
    const texte = qui === PROF ? brut : renumerote(brut)
    const heure = await $.clock.now()
    await update($, activites, tous => ({
      ...tous,
      [qui]: { texte, heure, nb: (tous[qui]?.nb ?? 0) + 1 },
    }))

    return next(e)
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'Pane', requestId: PANNEAU }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const t = await read($, tableau)
    const act = await read($, activites)
    const { num: deplie } = await read($, ouvert)
    const cols = Math.max(24, e.props.bodyColumns)
    const enLigne = e.props.placement === 'inline' || e.props.placement === 'widget'

    const COULEURS = { actif: 'success', pense: 'warning', arrete: 'inactive', bloque: 'error' } as const

    const barre = (part: number, large: number, couleur: string) => {
      const plein = Math.round(Math.min(1, Math.max(0, part)) * large)
      return (
        <Text>
          <Text color={couleur}>{'━'.repeat(plein)}</Text>
          <Text color="subtle">{'─'.repeat(large - plein)}</Text>
        </Text>
      )
    }

    const nomme = (a: Agent, v: Vue) => (
      <Text wrap="truncate-end">
        <Text color={COULEURS[v.etat]}>● </Text>
        <Text bold>
          {montre(a.num)} {a.nom}
        </Text>
      </Text>
    )

    const jauge = (v: Vue, large: number) => barre(v.total ? v.faits / v.total : 0, large, v.total > 0 && v.faits === v.total ? 'success' : 'suggestion')

    const compte = (v: Vue) => (
      <Box width={6} justifyContent="flex-end">
        <Text dimColor>
          {v.faits}/{v.total}
        </Text>
      </Box>
    )

    // Au-dessus de la saisie : une ligne par agent
    const ligne = (a: Agent) => {
      const v = vue(a, act[a.id], t.heure)
      const large = cols >= 110
      return (
        <Box flexDirection="row" gap={1}>
          <Box width={23}>{nomme(a, v)}</Box>
          {jauge(v, large ? 16 : 8)}
          {compte(v)}
          {large && (
            <Box width={40}>
              <Text wrap="truncate-end">
                <Text color="suggestion">{v.marque}</Text> {v.etape}
              </Text>
            </Box>
          )}
          <Text dimColor wrap="truncate-end">
            {v.direct}
            {v.age === '' ? '' : ` (${v.age})`}
          </Text>
        </Box>
      )
    }

    const somme = (agents: Agent[]) => {
      const tous = agents.flatMap(a => a.etapes)
      return { faits: tous.filter(x => x.etat === 'fait').length, total: tous.length }
    }

    const { faits, total } = somme(t.agents)
    const part = total ? faits / total : 0
    const actifs = t.agents.filter(a => a.statut === 'running').length
    const { cpu } = t
    const etat = (
      <Text wrap="truncate-end">
        <Text color={actifs === t.agents.length ? 'success' : 'warning'}>●</Text> {actifs} agents au travail
        {cpu !== null && (
          <Text>
            <Text color="subtle"> │ </Text>PC <Text color={cpu >= 90 ? 'error' : cpu >= 75 ? 'warning' : 'success'}>{cpu} %</Text>
          </Text>
        )}
        {t.heure > 0 && (
          <Text>
            <Text color="subtle"> │ </Text>
            <Text dimColor>{horloge(t.heure)}</Text>
          </Text>
        )}
      </Text>
    )
    const serveur = (
      <Text wrap="truncate-end">
        <Text dimColor>État : </Text>
        {t.serveur === '' ? "pas d'information" : t.serveur}
      </Text>
    )
    const pause = t.pause && <Text color="warning">Gros calculs en pause</Text>
    const attente = t.agents.length === 0 && (
      <Text dimColor>{t.heure === 0 ? 'Lecture en cours…' : 'Aucun agent numéroté pour le moment. Lance-les avec une description « Agent 1 : son rôle ».'}</Text>
    )

    if (enLigne) {
      return (
        <Box flexDirection="column">
          <Box flexDirection="row" gap={2}>
            <Text>
              <Text bold>{faits}</Text>/{total} étapes finies
            </Text>
            {etat}
            {cols >= 110 && ETAT !== '' && serveur}
            {cols >= 140 && pause}
          </Box>
          {attente}
          <Box flexDirection="column" marginTop={1} overflowY="scroll">
            {t.agents.map(ligne)}
          </Box>
        </Box>
      )
    }

    // ---- La salle de classe ----
    const tic = Math.floor(t.heure / PERIODE_MS)
    const haut = e.props.scroll.bodyRows
    const eleves = [...t.agents].sort((a, b) => rangDe(a.num) - rangDe(b.num) || a.num - b.num)
    const p = plan(cols, haut, Math.max(1, eleves.length))
    const spacieux = cols >= 66

    const dessin = (cle: string, quoi: string, image: () => Image, fond: string = SOL) => {
      if (e.surface === 'terminal') {
        const { Raster } = $.ui.resolve(e)
        const { columns, rows, cells } = encode(quoi, image, fond)
        return <Raster key={cle} columns={columns} rows={rows} cells={cells} />
      }
      return (
        <Box flexDirection="column" mono>
          {suites(image(), fond).map(l => (
            <Text>
              {l.map(s => (
                <Text color={s.encre} backgroundColor={s.fond}>
                  {s.texte}
                </Text>
              ))}
            </Text>
          ))}
        </Box>
      )
    }

    const bulle = (texte: string, large: number, nb: number) => (
      <Box flexDirection="column" width={large} backgroundColor={BULLE} paddingX={1}>
        {coupe(texte, large - 2, nb).map(l => (
          <Text color={ENCRE} backgroundColor={BULLE}>
            {l === '' ? ' ' : l}
          </Text>
        ))}
      </Box>
    )

    const trait = (part: number, large: number, couleur: string, vide: string, fond: string) => {
      const [plein, creux] = barreFine(part, large)
      return (
        <Text backgroundColor={fond}>
          <Text color={couleur}>{plein}</Text>
          <Text color={vide}>{creux}</Text>
        </Text>
      )
    }

    // La guirlande pend entre ses clous ; ses ampoules s'allument chacune à leur tour
    const AMPOULES = ['#ffd23f', '#ff7eb6', '#7fd1ae', '#8ecae6']
    const guirlande = (
      <Text backgroundColor={MUR}>
        {Array.from({ length: Math.floor(cols / 5) }, (_, i) => {
          const couleur = AMPOULES[i % AMPOULES.length] ?? CREME
          return (
            <Text>
              <Text color={BOIS_CLAIR}>{'╰─'}</Text>
              <Text color={(i + tic) % 3 === 0 ? melange(couleur, MUR, 0.55) : couleur}>●</Text>
              <Text color={BOIS_CLAIR}>{'─╯'}</Text>
            </Text>
          )
        })}
      </Text>
    )

    // Le tableau noir : l'état général
    const largeTableau = spacieux ? cols - 26 - (cols >= 84 ? 15 : 0) : cols
    const dedans = largeTableau - 4
    const pourcent = `${Math.floor(part * 100)} %`
    const titre = `${DEMO ? 'Démo · ' : ''}${faits}/${total} étapes${DEMO ? '' : ' finies'}${t.heure > 0 && dedans >= 34 ? ` · ${horloge(t.heure)}` : ''}`
    const repos = t.agents.length - actifs
    const parts = (SANS_GROUPE ? [] : [...GROUPES, AUTRES]).flatMap((g, i) => {
      const siens = t.agents.filter(a => rangDe(a.num) === i)
      const s = somme(siens)
      return siens.length === 0 ? [] : [{ texte: `${g.court} ${s.total ? Math.floor((100 * s.faits) / s.total) : 0}%`, teinte: teinteDe(i) }]
    })
    // Sous l'état : le message du projet s'il y en a un, puis les groupes, sur autant de lignes qu'il en reste
    const lignesGroupes = parLignes(parts.map(x => x.texte), dedans)
    const libres = Math.max(0, p.entete - 5)
    const nbMessage = t.serveur === '' ? 0 : Math.min(2, Math.max(1, libres - lignesGroupes.length))
    const ecrits = [
      <Text wrap="truncate-end" color={CRAIE} backgroundColor={TABLEAU} bold>
        {titre}
        {' '.repeat(Math.max(1, dedans - titre.length - pourcent.length))}
        {pourcent}
      </Text>,
      ...(p.entete >= 5 ? [trait(part, dedans, '#ffd23f', CRAIE_PALE, TABLEAU)] : []),
      <Text wrap="truncate-end" color={CRAIE} backgroundColor={TABLEAU}>
        {actifs} au travail{repos > 0 && `, ${repos} en attente`}
        {cpu !== null && (
          <Text>
            {' · PC '}
            <Text color={cpu >= 90 ? '#ff8a80' : cpu >= 75 ? '#ffd23f' : '#a5e6a0'}>{cpu} %</Text>
          </Text>
        )}
        {t.pause && <Text color="#ffd23f"> · pause</Text>}
      </Text>,
      ...(nbMessage === 0 ? [] : coupe(t.serveur, dedans, nbMessage).slice(0, libres)).map(l => (
        <Text wrap="truncate-end" color={CRAIE_PALE} backgroundColor={TABLEAU}>
          {l === '' ? ' ' : l}
        </Text>
      )),
      ...lignesGroupes.slice(0, Math.max(0, libres - nbMessage)).map(rangs => (
        <Text wrap="truncate-end" backgroundColor={TABLEAU}>
          {rangs.map((r, i) => (
            <Text color={parts[r]?.teinte ?? CRAIE}>
              {i > 0 ? ' ' : ''}
              {parts[r]?.texte ?? ''}
            </Text>
          ))}
        </Text>
      )),
    ].slice(0, p.entete - 2)
    const cadre = (texte: string) => (
      <Text color={BOIS_CLAIR} backgroundColor={TABLEAU}>
        {texte}
      </Text>
    )
    // Le cadre est dessiné en demi-cases
    const tableauNoir = (
      <Box flexDirection="column" width={largeTableau} height={p.entete}>
        {cadre(`▛${'▀'.repeat(largeTableau - 2)}▜`)}
        {Array.from({ length: p.entete - 2 }, (_, i) => (
          <Box flexDirection="row" width={largeTableau}>
            {cadre('▌')}
            <Box width={largeTableau - 2} paddingX={1} backgroundColor={TABLEAU}>
              {ecrits[i] ?? <Text> </Text>}
            </Box>
            {cadre('▐')}
          </Box>
        ))}
        {cadre(`▙${'▄'.repeat(largeTableau - 2)}▟`)}
      </Box>
    )

    // Le professeur, à côté du tableau
    const sien = act[PROF]
    const cours = sien === undefined ? 'Bonjour la classe !' : t.heure - sien.heure > 120000 ? 'Je surveille la classe' : sien.texte
    const professeur = (large: number, nb: number) => (
      <Box flexDirection="column" width={large}>
        {bulle(cours, large, nb)}
        <Box flexDirection="row">
          {dessin('prof', 'prof', () => eleve(0, 'actif', tic, true), MUR)}
          <Box flexDirection="column" justifyContent="flex-end">
            <Text color={CREME} backgroundColor={MUR} bold>
              0 Claude
            </Text>
            <Text color="#d9a77c" backgroundColor={MUR}>
              le prof
            </Text>
          </Box>
        </Box>
      </Box>
    )

    // Un élève : son bonhomme aux couleurs du groupe, et sa table ; un clic sur la table ouvre son cahier
    const place = (a: Agent, pieds: boolean) => {
      const v = vue(a, act[a.id], t.heure)
      const rang = allureDe(a.num)
      const g = groupeDe(a.num)
      const teinte = teinteDe(rang)
      const compte = `${v.faits}/${v.total}`
      const enCours = (['encours', 'bloque', 'afaire'] as const).map(s => a.etapes.find(x => x.etat === s)).find(x => x !== undefined)
      const fini = v.total > 0 && v.faits === v.total
      const humeur: Humeur = v.etat === 'arrete' && fini ? 'fini' : v.etat
      const etat = { actif: '#a5e6a0', pense: '#ffd23f', arrete: '#b8a89c', bloque: '#ff8a80' }[v.etat]
      const sansFiche = v.total === 0 && a.note === "pas d'information"
      const mini = p.taille === 'mini'
      const grand = p.taille === 'grand'
      const cote = p.large - LARGEUR_ASSIS
      // Le bout de la barre tombe au bord de la table
      const barreDe = (large: number) => trait(v.total ? v.faits / v.total : 0, Math.max(1, large), fini ? '#a5e6a0' : teinte, BOIS_CLAIR, SOL)
      const jauge = grand ? (
        <Box flexDirection="column">
          {barreDe(cote - 1)}
          <Text color={CREME}>{compte.padStart(cote - 1)}</Text>
        </Box>
      ) : (
        <Text>
          {barreDe(cote - compte.length - 2)}
          <Text color={CREME}> {compte}</Text>
        </Text>
      )
      const largeur = mini ? cote : p.large
      const plaque = ` ${montre(a.num)} `
      const tache = enCours?.court ?? motsCles(enCours?.nom ?? v.etape, largeur - 4)
      // La feuille posée sur la table : claire quand il travaille, rouge quand il est bloqué, rangée sinon
      const feuille = {
        actif: { fond: BULLE, encre: ENCRE }, pense: { fond: BULLE, encre: ENCRE }, bloque: { fond: '#ffc4b8', encre: '#7a1010' },
        fini: { fond: BOIS, encre: '#b9f0b4' }, arrete: { fond: BOIS, encre: '#e3d3c5' },
      }[humeur]
      const table = (
        <Button key={`agent-${a.num}`} label={`${montre(a.num)} ${a.nom}`} plain onPress={() => update($, ouvert, o => ({ num: o.num === a.num ? 0 : a.num }))}>
          <Box flexDirection="column" width={largeur - 1} backgroundColor={BOIS}>
            <Box width={largeur - 1} backgroundColor={BOIS_POLI}>
              <Text wrap="truncate-end" color={deplie === a.num ? '#ffd23f' : CREME} backgroundColor={BOIS_POLI} bold>
                <Text color={ENCRE} backgroundColor={teinte}>
                  {plaque}
                </Text>
                {mini ? '' : ' '}
                {nomCourt(a.nom)}
              </Text>
            </Box>
            {!mini && (
              <Box width={largeur - 1} paddingLeft={1} backgroundColor={BOIS}>
                <Text wrap="truncate-end" color={teinte} backgroundColor={BOIS}>
                  {BUTS[a.num] ?? a.but ?? ' '}
                </Text>
              </Box>
            )}
            <Box width={largeur - 1} paddingLeft={1} backgroundColor={feuille.fond}>
              <Text wrap="truncate-end" color={feuille.encre} backgroundColor={feuille.fond}>
                {sansFiche ? '· Pas de fiche' : `${v.marque} ${tache === '' && fini ? 'Terminé' : tache}`}
              </Text>
            </Box>
          </Box>
        </Button>
      )
      const bras = humeur === 'actif' ? (tic + a.num) % 2 : 0
      const groupe = `${rang}-${humeur}-${bras}-${grand ? 'grand' : 'petit'}`
      const corps = dessin(`eleve-${a.num}`, groupe, () => assis(rang, humeur, bras, !grand))

      if (mini) {
        return (
          <Box flexDirection="row" width={p.large} marginRight={1}>
            {corps}
            <Box flexDirection="column" width={cote}>
              {table}
              {jauge}
            </Box>
          </Box>
        )
      }
      return (
        <Box flexDirection="column" width={p.large} marginRight={1}>
          <Box flexDirection="row">
            {corps}
            <Box flexDirection="column" width={cote} justifyContent="flex-end">
              {fini && <Text color="#ffd23f">★ fini</Text>}
              {humeur === 'bloque' && !SANS_GROUPE && <Text color="#ff8a80">! bloqué</Text>}
              <Text wrap="truncate-end" color={teinte}>
                <Text color={etat}>●</Text> {SANS_GROUPE ? LEGENDES[v.etat] : g.court}
              </Text>
              {jauge}
            </Box>
          </Box>
          {table}
          {pieds && <Text color={BOIS_SOMBRE}>{`█${'▀'.repeat(largeur - 3)}█`}</Text>}
        </Box>
      )
    }

    // Le cahier de l'élève choisi : toutes ses étapes, sur la largeur de la classe, marge rouge comprise
    const cahier = (a: Agent) => {
      const page = (texte: string, couleur: string, gras = false) => (
        <Text wrap="truncate-end" color={couleur} backgroundColor={BULLE} bold={gras}>
          <Text color="#d1495b">│ </Text>
          {texte}
        </Text>
      )
      return (
        <Box flexDirection="column" width={cols - 1} backgroundColor={BULLE} paddingX={1}>
          {page(`${montre(a.num)} ${a.nom}${SANS_GROUPE ? '' : ` : ${groupeDe(a.num).titre}`}`, ENCRE, true)}
          {a.etapes.map(x => page(`${MARQUES[x.etat]} ${x.nom}`, { fait: '#2f6b3a', bloque: '#a3121f', encours: '#8a4b00', afaire: '#75655a' }[x.etat], x.etat === 'encours'))}
        </Box>
      )
    }

    return (
      <Box flexDirection="column">
        <Box flexDirection="column" width={cols} backgroundColor={MUR}>
          {p.guirlande && guirlande}
          <Box flexDirection="row" gap={spacieux ? 1 : 0}>
            {cols >= 84 && dessin('fenetre', '', () => fenetre(14, p.entete, tic), MUR)}
            {tableauNoir}
            {spacieux && professeur(24, p.entete - 4)}
          </Box>
        </Box>
        {attente}
        <Box flexDirection="column" overflowY="scroll">
          {rangees(eleves, p.nb).map((r, i) => {
            const choisi = r.find(a => a.num === deplie)
            // Les pieds des tables prennent la ligne d'écart ; la dernière rangée n'en a que s'il reste une ligne
            const pieds = p.ecart === 1 && p.taille !== 'mini' && ((i + 1) * p.nb < eleves.length || p.hauteur < haut)
            return (
              <Box flexDirection="column" marginTop={i > 0 && p.taille === 'mini' ? p.ecart : 0}>
                <Box flexDirection="row">{r.map(a => place(a, pieds))}</Box>
                {choisi !== undefined && cahier(choisi)}
              </Box>
            )
          })}
        </Box>
      </Box>
    )
  })
}
