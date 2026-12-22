// Dessins de la salle de classe : petits bonshommes, fenêtre, découpe des textes. Rien ici ne parle au moteur.

export const SOL = '#2e2320'
export const MUR = '#45303c'
export const BOIS = '#7a4e33'
export const BOIS_POLI = '#8d5c3e'
export const BOIS_SOMBRE = '#53331f'
export const BOIS_CLAIR = '#a8744b'
export const TABLEAU = '#1f4a39'
export const CRAIE = '#eef5e9'
export const CRAIE_PALE = '#a9c4b4'
export const BULLE = '#f6ead7'
export const ENCRE = '#40312a'
export const CREME = '#fff3df'

export type Humeur = 'actif' | 'pense' | 'arrete' | 'bloque' | 'fini'
// Une image : des rangées de points, null là où le fond se voit. Une case de texte fait 4 points sur 8, donc un point est carré.
export type Image = (string | null)[][]
const PX = 4
const PY = 8

// Un groupe = une couleur, une teinte claire pour ses textes et une coiffure, prises dans l'ordre des groupes
const COULEURS = ['#e8a04c', '#6fb1e0', '#7cc48a', '#e88fb8', '#b79ced', '#ef8a8a', '#f6d365', '#9ad0c2']
const TEINTES = ['#ffd08a', '#9fd8ff', '#b8f0c0', '#f7bfdc', '#d9c8ff', '#ffc0c0', '#ffeaa0', '#c4ece2']
export const teinteDe = (groupe: number): string => TEINTES[groupe % TEINTES.length] ?? '#ffd08a'
export const couleurDe = (groupe: number): string => COULEURS[groupe % COULEURS.length] ?? '#e8a04c'

const canaux = (c: string): number[] => [1, 3, 5].map(i => Number.parseInt(c.slice(i, i + 2), 16))
// part = 0 : a ; part = 1 : b
export function melange(a: string, b: string, part: number): string {
  const vers = canaux(b)
  return `#${canaux(a).map((v, i) => Math.round(v + ((vers[i] ?? v) - v) * part).toString(16).padStart(2, '0')).join('')}`
}

const toile = (cols: number, lignes: number): Image => Array.from({ length: lignes * PY }, () => Array<string | null>(cols * PX).fill(null))

// Un rectangle : x, y, largeur, hauteur, en points, et sa couleur
type Trait = readonly [number, number, number, number, string | null]
function peins(image: Image, traits: readonly Trait[]): void {
  for (const [x, y, large, haut, couleur] of traits) {
    for (let j = Math.max(0, y); j < y + haut; j++) {
      const rangee = image[j]
      if (rangee) for (let i = Math.max(0, x); i < Math.min(rangee.length, x + large); i++) rangee[i] = couleur
    }
  }
}

const [OR, OR_CLAIR, OR_SOMBRE] = ['#ffd23f', '#fff0a8', '#cf9a1c']
const [ROUGE, ROUGE_SOMBRE, BLANC] = ['#d1495b', '#97303f', '#fff8ee']
const [NUIT, NUIT_CLAIR, FEUILLE, FEUILLE_CLAIRE] = ['#4c4566', '#7a7199', '#5aa84a', '#8fd67c']

// Un caractère n'a que deux couleurs : chaque dessin est posé sur les cases pour ne jamais en demander trois (un essai le vérifie).
// Les coiffures : 12 points de haut, sur un corps qui occupe les points 16 à 44 en largeur
const COIFFES: readonly (readonly Trait[])[] = [
  // casque de chantier : on construit
  [[20, 4, 20, 4, OR], [22, 0, 16, 4, OR], [28, 0, 4, 8, OR_CLAIR], [16, 8, 28, 4, OR_SOMBRE]],
  // casque audio : on va vite
  [[18, 4, 24, 4, NUIT_CLAIR], [16, 8, 4, 4, NUIT_CLAIR], [40, 8, 4, 4, NUIT_CLAIR], [16, 12, 4, 12, NUIT], [40, 12, 4, 12, NUIT]],
  // béret de peintre : on dessine
  [[18, 4, 26, 4, ROUGE], [24, 2, 8, 6, ROUGE], [34, 0, 2, 4, ROUGE], [36, 2, 4, 6, ROUGE], [16, 8, 24, 4, ROUGE_SOMBRE], [40, 8, 4, 4, ROUGE]],
  // ruban de paquet : on emballe serré
  [[18, 0, 6, 8, OR], [24, 4, 4, 4, OR], [32, 4, 4, 4, OR], [36, 0, 6, 8, OR], [28, 2, 4, 8, OR_SOMBRE], [20, 8, 4, 4, OR], [36, 8, 4, 4, OR]],
  // couronne
  [[20, 4, 20, 8, OR], [20, 0, 2, 4, OR], [28, 0, 4, 4, OR], [38, 0, 2, 4, OR], [24, 8, 4, 4, ROUGE], [32, 8, 4, 4, '#4d96d9']],
  // bonnet de Noël
  [[20, 4, 20, 4, ROUGE], [24, 0, 16, 4, ROUGE], [40, 0, 6, 8, BLANC], [16, 8, 28, 4, BLANC]],
  // jeune pousse
  [[20, 0, 6, 4, FEUILLE_CLAIRE], [22, 4, 6, 4, FEUILLE_CLAIRE], [34, 0, 6, 4, FEUILLE], [32, 4, 6, 4, FEUILLE], [28, 4, 4, 6, FEUILLE]],
  // haut-de-forme
  [[20, 0, 20, 8, NUIT], [20, 6, 20, 2, ROUGE], [16, 8, 28, 4, NUIT_CLAIR]],
]
// La toque du prof, avec son pompon
const COIFFE_PROF: readonly Trait[] = [[12, 3, 36, 5, NUIT], [20, 8, 20, 4, NUIT_CLAIR], [44, 8, 2, 8, OR]]

// Un bonhomme assis : 15 cases de large, 4 de haut. `tic` change toutes les secondes et fait bouger les bras.
// petit : la dernière ligne sera coupée, les yeux remontent un peu.
export function eleve(groupe: number, humeur: Humeur, tic: number, prof = false, petit = false): Image {
  const dort = humeur === 'arrete'
  // Celui qui dort est dans la pénombre : on voit d'un coup d'oeil qui travaille
  const ombre = (c: string) => (dort ? melange(c, SOL, 0.45) : c)
  const corps = ombre(prof ? '#d97757' : couleurDe(groupe))
  const image = toile(15, 4)

  // La chaise : deux montants et une traverse
  const montant = prof ? 16 : 8
  peins(image, [
    [9, montant, 3, 32 - montant, BOIS_CLAIR], [48, montant, 3, 32 - montant, BOIS_CLAIR],
    [12, 24, 4, 4, BOIS], [44, 24, 4, 4, BOIS],
  ])
  // Le corps : coins arrondis, lumière à gauche, ombre à droite
  const flancs = prof ? 24 : 16
  peins(image, [
    [16, 12, 28, 20, corps], [18, 8, 24, 4, corps],
    [16, flancs, 1, 32 - flancs, melange(corps, '#ffffff', 0.35)], [42, flancs, 2, 32 - flancs, melange(corps, '#000000', 0.18)],
  ])
  // Les bras : levés l'un après l'autre au travail, posés sinon ; celui du prof tient la baguette
  const [gauche, droite] = prof ? [12, 20] : humeur === 'actif' ? (tic % 2 === 0 ? [12, 20] : [20, 12]) : [20, 20]
  peins(image, [[12, gauche, 4, 4, corps], [44, droite, 4, 4, corps]])

  const coiffe = prof ? COIFFE_PROF : (COIFFES[groupe % COIFFES.length] ?? COIFFE_PROF)
  peins(image, coiffe.map(([x, y, l, h, c]) => [x, y, l, h, c === null ? null : ombre(c)] as const))

  // Les yeux : ouverts au travail, levés quand il réfléchit, fermés quand il dort (tête basse) ou qu'il a fini (tête haute)
  const oeil = humeur === 'bloque' ? '#b00020' : '#2a1f1a'
  if (prof) {
    // Ses lunettes, le regard et la baguette vers le tableau, et la queue de sa bulle
    peins(image, [
      [20, 16, 4, 8, BLANC], [36, 16, 4, 8, BLANC], [20, 16, 2, 8, oeil], [36, 16, 2, 8, oeil],
      [19, 16, 1, 8, NUIT], [40, 16, 1, 8, NUIT], [24, 16, 12, 2, NUIT],
      [10, 12, 2, 4, BOIS_CLAIR], [8, 8, 2, 4, BOIS_CLAIR], [6, 4, 2, 4, BOIS_CLAIR], [4, 0, 2, 4, BOIS_CLAIR],
      [52, 0, 4, 4, BULLE], [50, 4, 2, 4, BULLE],
    ])
  } else if (dort || humeur === 'fini') {
    const y = dort && !petit ? 22 : 16
    peins(image, [[20, y, 8, 2, oeil], [32, y, 8, 2, oeil]])
  } else {
    const bas = (humeur === 'pense' ? 5 : 8) - (petit ? 2 : 0)
    peins(image, [[20, 16, 4, bas, oeil], [36, 16, 4, bas, oeil]])
  }
  return image
}

export const LARGEUR_ASSIS = 11

// L'élève sans la marge de la bulle : 11 cases de large, 4 de haut, ou 3 quand la place manque
export const assis = (groupe: number, humeur: Humeur, tic: number, petit = false): Image =>
  eleve(groupe, humeur, tic, false, petit).slice(0, (petit ? 3 : 4) * PY).map(l => l.slice(2 * PX, (2 + LARGEUR_ASSIS) * PX))

// Une étape en quelques mots : sans parenthèses ni petits mots, coupée entre deux mots
const VIDES = new Set(
  'le la les un une des du de au aux à et ou en dans sur sous avec sans pour par puis que qui est sont son sa ses ce cette ces tout toute tous depuis chaque vers'.split(' '),
)
export function motsCles(texte: string, large: number): string {
  const mots = texte
    .replace(/\([^)]*\)/g, ' ')
    .replace(/(\d) x (\d)/g, '$1x$2')
    .replace(/(^|[\s«])(?:[ldnsj]|qu)['’]/gi, '$1')
    .split(/[\s:,;«».]+/)
    .filter(m => m !== '' && !VIDES.has(m.toLowerCase()))
  let r = ''
  for (const m of mots) {
    const essai = r === '' ? m : `${r} ${m}`
    if (essai.length > large) break
    r = essai
  }
  return r === '' ? texte.slice(0, large) : r
}

export type Taille = 'grand' | 'moyen' | 'mini'
export type Plan = { taille: Taille; nb: number; large: number; ecart: 0 | 1; entete: number; guirlande: boolean; hauteur: number }

// Une place, écart non compris : lignes, et largeur en dessous de laquelle on ne lit plus rien
const PLACES: Record<Taille, { lignes: number; large: number }> = {
  grand: { lignes: 7, large: 20 },
  moyen: { lignes: 6, large: 20 },
  mini: { lignes: 3, large: 23 },
}

// Choisit la plus grande taille qui montre tous les élèves d'un coup ; si rien ne tient, la plus petite, qui défile.
export function plan(cols: number, haut: number, eleves: number): Plan {
  const entetes = cols >= 66 ? [8, 7, 6] : [5, 4]
  let dernier: Plan | undefined
  for (const [taille, ecart] of [['grand', 1], ['moyen', 1], ['grand', 0], ['moyen', 0], ['mini', 1], ['mini', 0]] as const) {
    const { lignes, large } = PLACES[taille]
    const max = Math.max(1, Math.floor(cols / (large + 1)))
    for (let nb = 1; nb <= max; nb++) {
      const n = Math.ceil(eleves / nb)
      for (const guirlande of [true, false]) {
        for (const entete of entetes) {
          const hauteur = (guirlande ? 1 : 0) + entete + n * (lignes + ecart) - ecart
          dernier = { taille, nb, large: Math.floor(cols / nb) - 1, ecart, entete, guirlande, hauteur }
          if (hauteur <= haut) return dernier
        }
      }
    }
  }
  return dernier as Plan
}

// Une fenêtre sur une nuit de neige, avec un chat endormi sur le rebord. large et haut en cases.
export function fenetre(large: number, haut: number, tic: number): Image {
  const image = toile(large, haut)
  const [w, h] = [large * PX, haut * PY]
  // Le ciel s'éclaircit vers le bas, une nuance par ligne de cases
  const ciel = (l: number) => melange('#121a38', '#46588c', l / haut)
  for (let l = 0; l < haut; l++) peins(image, [[0, l * PY, w, PY, ciel(l)]])
  // La lune, le sapin et la neige au sol
  peins(image, [
    [w - 16, 8, 8, 12, '#ffe9a8'], [w - 18, 12, 12, 4, '#ffe9a8'],
    [w - 20, h - 24, 8, 8, '#3d8a68'], [w - 22, h - 16, 12, 4, '#2f6b52'], [w - 24, h - 12, 16, 4, '#2f6b52'],
    [0, h - 8, w, 4, '#dfe9f5'],
  ])
  // Le chat roulé en boule : son dos se soulève quand il respire
  const souffle = tic % 4 < 2 ? 0 : 1
  peins(image, [
    [4, h - 20, 2, 4, '#e8964c'], [14, h - 20, 2, 4, '#e8964c'], [4, h - 16, 12, 12, '#e8964c'],
    [4, h - 10, 4, 2, '#3a2418'], [12, h - 10, 4, 2, '#3a2418'],
    [16, h - 14 - souffle, 4, 10 + souffle, '#c06f2c'], [20, h - 12 - souffle, 4, 8 + souffle, '#c06f2c'],
  ])
  // La pointe du sapin toucherait la lune dans la fenêtre la plus basse
  if (haut > 6) peins(image, [[w - 18, h - 28, 4, 4, '#3d8a68']])
  // Les flocons descendent d'une demi-case par seconde, seulement dans les cases où il n'y a que le ciel
  for (let i = 0; i < large + 2; i++) {
    const c = 1 + ((i * 5) % (large - 2))
    const y = PY + 4 * ((i * 7 + tic) % (h / 4 - 4))
    const l = Math.floor(y / PY)
    const vide = image.slice(l * PY, (l + 1) * PY).every(r => r.slice(c * PX, (c + 1) * PX).every(p => p === ciel(l)))
    if (vide) peins(image, [[c * PX + (i % 2) * 2, y, 2, 4, i % 3 === 0 ? '#ffffff' : '#b9c9e6']])
  }
  // Le cadre, le montant et le rebord
  peins(image, [[0, 0, 2, h, BOIS_CLAIR], [w - 2, 0, 2, h, BOIS_CLAIR], [0, 0, w, 4, BOIS_CLAIR], [w / 2 - 2, 0, 4, h, BOIS_CLAIR], [0, h - 4, w, 4, BOIS_CLAIR]])
  return image
}

// Les caractères de bloc, chacun avec les points qu'il remplit : bit = y * 4 + x
const masque = (dedans: (x: number, y: number) => boolean): number => {
  let m = 0
  for (let y = 0; y < PY; y++) for (let x = 0; x < PX; x++) if (dedans(x, y)) m |= 1 << (y * PX + x)
  return m >>> 0
}
// Quarts dans l'ordre haut gauche, haut droite, bas gauche, bas droite
const QUARTS: [number, string][] = [
  [0x2598, '1000'], [0x259d, '0100'], [0x2596, '0010'], [0x2597, '0001'], [0x2580, '1100'], [0x258c, '1010'], [0x259a, '1001'],
]
const GLYPHES: [number, number][] = [
  ...QUARTS.map(([code, q]): [number, number] => [code, masque((x, y) => q[(y < 4 ? 0 : 2) + (x < 2 ? 0 : 1)] === '1')]),
  ...[1, 2, 3, 5, 6, 7].map((n): [number, number] => [0x2580 + n, masque((_, y) => y >= PY - n)]),
  [0x258e, masque(x => x < 1)],
  [0x258a, masque(x => x < 3)],
]
const compteBits = (m: number): number => {
  let n = 0
  for (let r = m >>> 0; r !== 0; r = (r & (r - 1)) >>> 0) n++
  return n
}
const ecartDe = (a: string, b: string): number => {
  const vers = canaux(b)
  return canaux(a).reduce((n, v, i) => n + (v - (vers[i] ?? 0)) ** 2, 0)
}

// Une case du terminal : un caractère et deux couleurs. S'il y a plus de deux couleurs, les plus rares prennent la plus proche.
type Case = { code: number; encre: string; fond: string }
function enCase(points: string[]): Case {
  const nb = new Map<string, number>()
  for (const p of points) nb.set(p, (nb.get(p) ?? 0) + 1)
  const [a = SOL, b] = [...nb.keys()].sort((x, y) => (nb.get(y) ?? 0) - (nb.get(x) ?? 0))
  if (b === undefined) return { code: 0x2580, encre: a, fond: a }
  let m = 0
  points.forEach((p, i) => {
    if (p === b || (p !== a && ecartDe(p, b) < ecartDe(p, a))) m |= 1 << i
  })
  let choix: Case = { code: 0x2580, encre: a, fond: a }
  let moins = 33
  for (const [code, g] of GLYPHES) {
    const faux = compteBits(m ^ g)
    if (faux < moins) [moins, choix] = [faux, { code, encre: b, fond: a }]
    if (32 - faux < moins) [moins, choix] = [32 - faux, { code, encre: a, fond: b }]
  }
  return choix
}

export function mosaique(image: Image, fond: string = SOL): Case[][] {
  const large = (image[0]?.length ?? 0) / PX
  return Array.from({ length: image.length / PY }, (_, l) =>
    Array.from({ length: large }, (_, c) =>
      enCase(Array.from({ length: PX * PY }, (_, i) => image[l * PY + Math.floor(i / PX)]?.[c * PX + (i % PX)] ?? fond)),
    ),
  )
}

const nombre = (c: string): number => Number.parseInt(c.slice(1), 16)

// Pour l'élément Raster du terminal
export function cases(image: Image, fond: string = SOL): string {
  const mots = Uint32Array.from(mosaique(image, fond).flat().flatMap(c => [c.code, nombre(c.encre), nombre(c.fond)]))
  const octets = new Uint8Array(mots.buffer) as unknown as { toBase64(): string }
  return octets.toBase64()
}

// Le même dessin en suites de caractères de mêmes couleurs, là où Raster n'existe pas
export function suites(image: Image, fond: string = SOL): { texte: string; encre: string; fond: string }[][] {
  return mosaique(image, fond).map(rangee => {
    const ligne: { texte: string; encre: string; fond: string }[] = []
    for (const c of rangee) {
      const avant = ligne[ligne.length - 1]
      if (avant && avant.encre === c.encre && avant.fond === c.fond) avant.texte += String.fromCharCode(c.code)
      else ligne.push({ texte: String.fromCharCode(c.code), encre: c.encre, fond: c.fond })
    }
    return ligne
  })
}

// Une barre au demi-caractère près : la partie pleine et le reste
export function barreFine(part: number, large: number): [string, string] {
  const demis = Math.round(Math.min(1, Math.max(0, part)) * large * 2)
  const plein = '━'.repeat(Math.floor(demis / 2)) + (demis % 2 === 1 ? '╾' : '')
  return [plein, '─'.repeat(large - plein.length)]
}

// Coupe un texte en exactement `nb` lignes de `large` caractères au plus, avec « … » s'il en reste.
export function coupe(texte: string, large: number, nb: number): string[] {
  const lignes: string[] = []
  let ligne = ''
  for (const mot of texte.split(/\s+/).filter(m => m !== '')) {
    const essai = ligne === '' ? mot : `${ligne} ${mot}`
    if (essai.length <= large) ligne = essai
    else {
      if (ligne !== '') lignes.push(ligne)
      ligne = mot
      while (ligne.length > large) {
        lignes.push(ligne.slice(0, large))
        ligne = ligne.slice(large)
      }
    }
  }
  if (ligne !== '') lignes.push(ligne)
  if (lignes.length > nb) {
    const derniere = lignes[nb - 1] ?? ''
    lignes[nb - 1] = `${derniere.slice(0, large - 1)}…`
  }
  return Array.from({ length: nb }, (_, i) => lignes[i] ?? '')
}

// Range les élèves par rangées de `nb` tables
export function rangees<T>(tous: T[], nb: number): T[][] {
  const r: T[][] = []
  for (let i = 0; i < tous.length; i += nb) r.push(tous.slice(i, i + nb))
  return r
}
