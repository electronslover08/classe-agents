import { expect, mock, test } from 'claude-code/testing'

import { MUR, assis, barreFine, cases, coupe, couleurDe, eleve, fenetre, melange, mosaique, motsCles, plan, rangees, suites } from './classe'
import { classeFictive } from './demo'
import { BUTS, CPU, DEMO, GROUPES, fiche } from './reglages'
import { gardeFinies, lisAgent, lisCpu, liste, montre, nomCourt, parLignes, renumerote, vue } from './register'

const PANE = {
  plugin: 'avancee-agents',
  component: 'Pane',
  requestId: 'avancee-agents',
  props: {
    title: 'Avancée des agents',
    isFocused: false,
    bodyColumns: 50,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

const FICHIER = JSON.stringify({
  nom: 'Assemblage',
  but: 'Monter le tout',
  etapes: [
    { nom: 'Câbles', etat: 'fait' },
    { nom: 'Essai négatif', etat: 'encours' },
    { nom: 'Vrai jeu', etat: 'afaire' },
  ],
  note: '',
})

test('la lecture des fichiers', async () => {
  expect(lisAgent(12, FICHIER).etapes.length).toBe(3)
  expect(lisAgent(12, '{"etapes":[{"nom":"x","etat":"bizarre"}]}').etapes[0]?.etat).toBe('afaire')
  expect(lisCpu('10:38 minute occupé 11 % ; attribué 8 %\n10:39 PIC occupé 96 % ; x')).toBe(96)
  expect(lisCpu('rien')).toBe(null)
  const etapes = lisAgent(12, FICHIER).etapes
  expect(gardeFinies(etapes, ['Câbles', 'Effacée']).map(x => x.nom).join()).toBe('Effacée,Câbles,Essai négatif,Vrai jeu')
  expect(liste([lisAgent(12, FICHIER)])).toBe(`${montre(12)} Assemblage : 1/3\n  ✔ Câbles\n  ▶ Essai négatif\n  · Vrai jeu`)
  expect(lisAgent(12, FICHIER).but).toBe('Monter le tout')
  expect(lisAgent(12, '{}').but).toBeUndefined()
})

test('les dessins et les textes de la classe', async () => {
  expect(coupe('Relit le câblage de la seconde version', 14, 2).join('|')).toBe('Relit le|câblage de la…')
  expect(coupe('court', 14, 2).join('|')).toBe('court|')
  expect(coupe('anticonstitutionnellement', 10, 2).every(l => l.length <= 10)).toBe(true)
  expect(rangees([1, 2, 3, 4], 3).map(l => l.length).join()).toBe('3,1')
  // Combien de couleurs dans la case la plus chargée d'un dessin
  const couleursParCase = (image: (string | null)[][]): number => {
    let plus = 0
    for (let y = 0; y < image.length; y += 8) {
      for (let x = 0; x < (image[0]?.length ?? 0); x += 4) {
        plus = Math.max(plus, new Set(image.slice(y, y + 8).flatMap(l => l.slice(x, x + 4))).size)
      }
    }
    return plus
  }
  for (const humeur of ['actif', 'pense', 'arrete', 'bloque', 'fini'] as const) {
    for (let rang = 0; rang < 17; rang++) {
      const image = eleve(rang, humeur, rang)
      // Un point fait un quart de case en largeur, un huitième en hauteur
      expect(image.length).toBe(32)
      expect(image.every(l => l.length === 60)).toBe(true)
      expect(couleursParCase(image) <= 2).toBe(true)
      expect(couleursParCase(assis(rang, humeur, rang, true)) <= 2).toBe(true)
      // 15 x 4 cases de 12 octets, en base 64
      expect(cases(image).length).toBe(960)
      expect(suites(image).every(l => l.reduce((n, s) => n + s.texte.length, 0) === 15)).toBe(true)
    }
  }
  expect(couleursParCase(eleve(0, 'actif', 0, true)) <= 2).toBe(true)
  for (const haut of [6, 7, 8]) {
    for (let tic = 0; tic < 60; tic++) {
      expect(fenetre(14, haut, tic).length).toBe(haut * 8)
      expect(couleursParCase(fenetre(14, haut, tic)) <= 2).toBe(true)
    }
  }
  expect(assis(3, 'actif', 1).length).toBe(32)
  expect(assis(3, 'actif', 1).every(l => l.length === 44)).toBe(true)
  expect(assis(3, 'actif', 1, true).length).toBe(24)
  // Le terminal peint 1024 paires de couleurs à la fois : les huit groupes dans toutes les humeurs doivent y tenir
  const paires = new Set<string>()
  const compte = (image: (string | null)[][], fond?: string) => mosaique(image, fond).flat().forEach(c => paires.add(`${c.encre} ${c.fond}`))
  for (const humeur of ['actif', 'pense', 'arrete', 'bloque', 'fini'] as const) for (let g = 0; g < 8; g++) for (const tic of [0, 1]) compte(assis(g, humeur, tic))
  compte(eleve(0, 'actif', 0, true), MUR)
  compte(fenetre(14, 8, 3), MUR)
  expect(paires.size <= 1024).toBe(true)
  expect(melange('#000000', '#ffffff', 0.5)).toBe('#808080')
  expect(barreFine(0.5, 9).join('|')).toBe('━━━━╾|────')
  expect(barreFine(1, 4).join('|')).toBe('━━━━|')
  expect(parLignes(['abc', 'de', 'fghi', 'j'], 6).map(l => l.join()).join('|')).toBe('0,1|2,3')
  // Quatre groupes, quatre allures
  expect(new Set([0, 1, 2, 3].map(couleurDe)).size).toBe(4)
  expect(new Set([0, 1, 2, 3].map(g => cases(assis(g, 'actif', 0)))).size).toBe(4)
  expect(motsCles("Touches : place de la mémoire dans la v2, câbles (12 ticks)", 24)).toBe('Touches place mémoire v2')
  expect(motsCles("v2, 10 x 3 : premier essai de l'écran", 17)).toBe('v2 10x3 premier')
  expect(renumerote('agents 24 à 27, puis agent 9 et 12 blocs', 10)).toBe('agents 14 à 17, puis agent 9 et 2 blocs')
  expect(renumerote('Agents 21, 22 et 23 : 48 ticks', 10)).toBe('Agents 11, 12 et 13 : 48 ticks')
  if (GROUPES[0]) expect(nomCourt(`${GROUPES[0].court} : nombres et clavier`)).toBe('Nombres et clavier')
  expect(nomCourt('Assemblage')).toBe('Assemblage')
  const courts = lisAgent(21, '{"nom":"x","etapes":[{"nom":"Travail de la poudre compté","etat":"encours","court":"Compter la poudre"},{"nom":"b","etat":"afaire"}]}')
  expect(courts.etapes.map(x => x.court ?? '-').join()).toBe('Compter la poudre,-')
  // Sa fenêtre fait 208 x 51 : le panneau a donc 85 à 93 colonnes et 45 à 50 lignes, toute la classe doit y tenir
  for (const cols of [85, 90, 93]) {
    for (const haut of [45, 47, 50]) {
      for (const nb of [16, 17, 20]) {
        const p = plan(cols, haut, nb)
        expect(p.taille).toBe(haut >= 47 ? 'grand' : p.taille)
        expect(p.hauteur <= haut).toBe(true)
        expect(p.large * p.nb + p.nb <= cols).toBe(true)
      }
    }
  }
  expect(plan(50, 45, 17).hauteur <= 45).toBe(true)
  expect(plan(120, 90, 17).taille).toBe('grand')
})

test('les vingt élèves fictifs', async () => {
  const debut = classeFictive(1_000_000, 0)
  expect(debut.agents.length).toBe(20)
  expect(new Set(debut.agents.map(a => vue(a, debut.activites[a.id], 1_000_000).etat)).size).toBe(4)
  expect(debut.agents.flatMap(a => a.etapes).every(x => x.nom.length <= 16)).toBe(true)
  const finis = (ecoule: number) => classeFictive(1_000_000, ecoule).agents.flatMap(a => a.etapes).filter(x => x.etat === 'fait').length
  expect(finis(300_000) > finis(0)).toBe(true)
  expect(finis(15 * 60_000)).toBe(finis(0))
})

// Le premier agent du premier groupe sert d'exemple : l'essai suit les réglages du projet
const N = GROUPES[0]?.numeros[0] ?? 1
// Le moteur rend les chemins avec les barres du système
const est = (chemin: string, attendu: string): boolean => chemin.replaceAll('\\', '/').endsWith(`/projet/${attendu}`)

if (DEMO) test('le panneau montre les élèves fictifs', async ($, on) => {
  mock.clock(on, { now: 1_000_000 })
  on('command.register', () => ({ value: { command: 'avancee' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  // En démo, rien n'est demandé au moteur ni au disque
  on('agent.list', () => { throw new Error('agents lus en démo') })
  on('fs.stat', () => { throw new Error('disque lu en démo') })
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  // La commande attend la fin du relevé, l'ouverture de session non
  await $.command.run({ command: 'avancee', args: 'tout' } as never)
  for (const surface of ['terminal', 'desktop'] as const) {
    for (const [bodyColumns, bodyRows] of [[88, 47], [93, 50], [85, 45], [50, 45], [30, 45], [120, 90]] as const) {
      const ui = await $.ui.mount({ ...PANE, props: { ...PANE.props, bodyColumns, scroll: { ...PANE.props.scroll, bodyRows } }, surface })
      expect(await ui.find({ type: 'Text', text: /Démo/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /1 +Fondations/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /20 +Sauvegardes/ })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /Branchements/ })).toBeUndefined()
      await ui.press({ key: 'agent-1' })
      expect(await ui.find({ type: 'Text', text: /Branchements/ })).toBeDefined()
      await ui.press({ key: 'agent-1' })
      await ui.unmount()
    }
  }
})

if (!DEMO) test("le panneau montre l'étape, le compte et l'activité de l'agent", async ($, on) => {
  mock.clock(on, { now: 1_000_000 })
  on('command.register', () => ({ value: { command: 'avancee' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('tool.call', () => ({ result: {} }))
  on('agent.list', () => ({
    value: [{ id: 'a12', description: `Agent ${N} : assemblage`, type: 'general-purpose', status: 'running', kind: 'local_agent', taskStatus: 'running' }],
  }) as never)
  on('fs.stat', (_, e) => {
    if (!est(e.path, fiche(N)) && !est(e.path, CPU)) throw new Error('ENOENT')
    return { value: { kind: 'file', size: 100, mtimeMs: 999_000, isLink: false } }
  })
  on('fs.read', (_, e) => ({ value: est(e.path, CPU) ? 'occupé 42 %' : FICHIER }) as never)

  await $.session.start({ cwd: '/projet', surface: 'terminal', isInteractive: true })
  await $.tool.call({ tool: 'Bash', command: 'ls', description: 'Joue 7x8', agentId: 'a12' } as never)

  for (const surface of ['terminal', 'desktop'] as const) {
    for (const [placement, bodyColumns, bodyRows] of [['dock', 50, 45], ['dock', 30, 45], ['dock', 92, 48], ['dock', 92, 45], ['dock', 120, 90], ['inline', 50, 20], ['inline', 204, 20]] as const) {
      const ui = await $.ui.mount({ ...PANE, props: { ...PANE.props, placement, bodyColumns, scroll: { ...PANE.props.scroll, bodyRows } }, surface })
      expect(await ui.find({ type: 'Text', text: new RegExp(`${montre(N)} +Assemblage`) })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /1\/3/ })).toBeDefined()
      if (placement === 'dock' || bodyColumns > 90) expect(await ui.find({ type: 'Text', text: placement === 'dock' ? /Essai/ : /Essai négatif/ })).toBeDefined()
      if (placement === 'dock' && bodyColumns > 90) expect(await ui.find({ type: 'Text', text: new RegExp(BUTS[N] ?? 'Monter le tout') })).toBeDefined()
      expect(await ui.find({ type: 'Text', text: /42 %/ })).toBeDefined()
      // La pensée ne se montre plus dans la classe, seulement dans la version sur une ligne
      if (placement === 'dock') expect(await ui.find({ type: 'Text', text: /Joue 7x8/ })).toBeUndefined()
      else expect(await ui.find({ type: 'Text', text: /Joue 7x8/ })).toBeDefined()
      if (placement === 'dock') {
        if (bodyColumns > 90) expect(await ui.find({ type: 'Text', text: new RegExp(GROUPES[0]?.court ?? 'Actif') })).toBeDefined()
        expect(await ui.find({ type: 'Text', text: /au travail/ })).toBeDefined()
        if (bodyColumns >= 66) expect(await ui.find({ type: 'Text', text: /le prof/ })).toBeDefined()
        expect(await ui.find({ type: 'Text', text: /Vrai jeu/ })).toBeUndefined()
        await ui.press({ key: `agent-${N}` })
        expect(await ui.find({ type: 'Text', text: /Vrai jeu/ })).toBeDefined()
        expect(await ui.find({ type: 'Text', text: new RegExp(GROUPES[0]?.titre ?? 'Assemblage') })).toBeDefined()
        await ui.press({ key: `agent-${N}` })
        expect(await ui.find({ type: 'Text', text: /Vrai jeu/ })).toBeUndefined()
      }
      await ui.unmount()
    }
  }
})

if (!DEMO) test("la classe s'ouvre d'elle-même au premier agent numéroté, une seule fois", async ($, on) => {
  mock.clock(on, { now: 1_000_000 })
  let ouvertures = 0
  let agents: unknown[] = []
  on('command.register', () => ({ value: { command: 'avancee' } }))
  on('ui.open', () => {
    ouvertures++
    return { value: { isPlaced: true } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('agent.list', () => ({ value: agents }) as never)
  on('fs.stat', () => { throw new Error('ENOENT') })
  const releve = () => $.command.run({ command: 'avancee', args: 'tout' } as never)

  await $.session.start({ cwd: '/projet', surface: 'terminal', isInteractive: true })
  await releve()
  expect(ouvertures).toBe(0)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /Aucun agent numéroté/ })).toBeDefined()
  await ui.unmount()
  agents = [{ id: 'x', description: 'Explore le code', type: 'Explore', status: 'running', kind: 'local_agent', taskStatus: 'running' }]
  await releve()
  expect(ouvertures).toBe(0)
  agents = [{ id: 'a1', description: 'Agent 1 : plan', type: 'general-purpose', status: 'running', kind: 'local_agent', taskStatus: 'running' }]
  await releve()
  await releve()
  expect(ouvertures).toBe(1)
})
