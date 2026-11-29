import type {
  LanguageCode,
  NarrativeDefinition,
  NarrativeId,
  TraderPreferences,
} from './types.ts'

export const MIN_PINNED_NARRATIVES = 1
export const MAX_PINNED_NARRATIVES = 5

export const PRESET_NOTIONALS = [100, 250, 500] as const
export const DEFAULT_NOTIONAL_USD = 250
export const MIN_NOTIONAL_USD = 10
export const MAX_NOTIONAL_USD = 1000

export function sanitizeNotionalUsd(raw: unknown, maxUsd: number = MAX_NOTIONAL_USD): number {
  const effectiveMax = Number.isFinite(maxUsd) && maxUsd >= MIN_NOTIONAL_USD ? Math.floor(maxUsd) : MAX_NOTIONAL_USD
  const numeric = typeof raw === 'number' ? raw : typeof raw === 'string' ? Number.parseFloat(raw) : Number.NaN
  if (!Number.isFinite(numeric)) return DEFAULT_NOTIONAL_USD
  const rounded = Math.round(numeric)
  if (rounded < MIN_NOTIONAL_USD) return MIN_NOTIONAL_USD
  if (rounded > effectiveMax) return effectiveMax
  return rounded
}

/**
 * Verified 8-Narrative Live Catalog (32 OKX V5 Demo Perpetual USDT-SWAP symbols,
 * every pair verified live + normal ruleType on OKX V5 Demo `x-simulated-trading: 1`).
 */
export const NARRATIVE_CATALOG: readonly NarrativeDefinition[] = [
  {
    id: 'ai-agents',
    name: 'AI Agents',
    shortName: 'AI AGENTS',
    description: {
      en: 'Autonomous AI agent networks, decentralized compute, and on-chain intelligence protocols.',
      id: 'Jaringan agen AI otonom, komputasi terdesentralisasi, dan protokol kecerdasan on-chain.',
    },
    symbols: ['NEAR', 'KAITO', 'ACT', 'AI16Z'],
    keywords: ['ai', 'agent', 'near', 'kaito', 'act', 'ai16z', 'llm', 'compute', 'gpu', 'bittensor', 'intelligence'],
  },
  {
    id: 'ton-l1',
    name: 'TON & L1',
    shortName: 'TON & L1',
    description: {
      en: 'High-throughput Layer 1 blockchains including Telegram Gram/TON, Solana, Sui, and Bitcoin.',
      id: 'Blockchain Layer 1 berkecepatan tinggi termasuk Telegram Gram/TON, Solana, Sui, dan Bitcoin.',
    },
    symbols: ['GRAM', 'SOL', 'SUI', 'BTC'],
    keywords: ['ton', 'gram', 'telegram', 'solana', 'sol', 'sui', 'bitcoin', 'btc', 'layer 1', 'l1', 'etf'],
  },
  {
    id: 'depin',
    name: 'DePIN',
    shortName: 'DEPIN',
    description: {
      en: 'Decentralized physical infrastructure for storage, bandwidth, GPU video rendering, and edge compute.',
      id: 'Infrastruktur fisik terdesentralisasi untuk penyimpanan, bandwidth, rendering GPU, dan komputasi edge.',
    },
    symbols: ['FIL', 'GRASS', 'LPT', 'THETA'],
    keywords: ['depin', 'filecoin', 'fil', 'grass', 'livepeer', 'lpt', 'theta', 'storage', 'bandwidth', 'infrastructure', 'decentralized'],
  },
  {
    id: 'gaming',
    name: 'Gaming',
    shortName: 'GAMING',
    description: {
      en: 'Web3 game studios, in-game asset economies, NFT gaming chains, and virtual worlds.',
      id: 'Studio game Web3, ekonomi aset dalam game, jaringan gaming NFT, dan dunia virtual.',
    },
    symbols: ['IMX', 'AXS', 'SAND', 'MAGIC'],
    keywords: ['gaming', 'gamefi', 'immutable', 'imx', 'axie', 'axs', 'sandbox', 'sand', 'magic', 'treasure', 'metaverse', 'nft'],
  },
  {
    id: 'defi',
    name: 'DeFi',
    shortName: 'DEFI',
    description: {
      en: 'On-chain perpetual DEXs, lending markets, synthetic dollars, and liquidity protocols.',
      id: 'DEX perpetual on-chain, pasar pinjam-meminjam, dolar sintetis, dan protokol likuiditas.',
    },
    symbols: ['AAVE', 'ENA', 'CRV', 'INJ'],
    keywords: ['defi', 'aave', 'ethena', 'ena', 'curve', 'crv', 'injective', 'inj', 'dex', 'tvl', 'yield', 'lending', 'perp'],
  },
  {
    id: 'rwa',
    name: 'RWA',
    shortName: 'RWA',
    description: {
      en: 'Tokenized Treasuries, institutional credit rails, and real-world asset oracles.',
      id: 'Obligasi negara ter-tokenisasi, jalur kredit institusi, dan oracle aset dunia nyata.',
    },
    symbols: ['LINK', 'AVAX', 'SYRUP', 'XLM'],
    keywords: ['rwa', 'tokenized', 'tokenization', 'chainlink', 'link', 'avalanche', 'avax', 'syrup', 'maple', 'stellar', 'xlm', 'treasury', 'blackrock', 'real world'],
  },
  {
    id: 'layer-2',
    name: 'Layer 2',
    shortName: 'LAYER 2',
    description: {
      en: 'Ethereum scaling rollups (Optimistic & ZK) and omnichain L2 interoperability rails.',
      id: 'Rollup penskalaan Ethereum (Optimistic & ZK) dan jalur interoperabilitas L2 omnichain.',
    },
    symbols: ['ARB', 'OP', 'LINEA', 'ZRO'],
    keywords: ['layer 2', 'l2', 'rollup', 'arbitrum', 'arb', 'optimism', 'op', 'linea', 'layerzero', 'zro', 'ethereum', 'eth'],
  },
  {
    id: 'memes',
    name: 'Memes',
    shortName: 'MEMES',
    description: {
      en: 'High-beta retail sentiment and community memecoins tracking speculative risk appetite.',
      id: 'Memecoin komunitas ber-beta tinggi yang mencerminkan sentimen ritel dan selera risiko pasar.',
    },
    symbols: ['DOGE', 'PEPE', 'SHIB', 'BOME'],
    keywords: ['meme', 'memecoin', 'doge', 'dogecoin', 'pepe', 'shib', 'shiba', 'bome', 'retail'],
  },
] as const

export const DEFAULT_PINNED_NARRATIVES: readonly NarrativeId[] = [
  'ai-agents',
  'ton-l1',
  'depin',
  'defi',
  'memes',
] as const

export const ALL_CATALOG_SYMBOLS: readonly string[] = NARRATIVE_CATALOG.flatMap(n => [...n.symbols])

export function toOkxSwapInstId(symbol: string): string {
  return `${symbol.toUpperCase()}-USDT-SWAP`
}

export function getNarrativeDefinition(id: NarrativeId): NarrativeDefinition {
  const found = NARRATIVE_CATALOG.find(item => item.id === id)
  if (!found) {
    throw new Error(`Unknown narrative id: ${id}`)
  }
  return found
}

export function createDefaultPreferences(): TraderPreferences {
  const enabledTokensByNarrative = {} as Record<NarrativeId, string[]>
  for (const narrative of NARRATIVE_CATALOG) {
    // Enable the first 3 symbols by default so G2 displays a crisp 3-token glanceable row.
    enabledTokensByNarrative[narrative.id] = narrative.symbols.slice(0, 3)
  }

  return {
    pinnedNarrativeIds: [...DEFAULT_PINNED_NARRATIVES],
    enabledTokensByNarrative,
    language: 'en',
    defaultNotionalUsd: 250,
  }
}

export function sanitizePreferences(raw: unknown): TraderPreferences {
  const defaults = createDefaultPreferences()
  if (!raw || typeof raw !== 'object') {
    return defaults
  }

  const candidate = raw as Partial<TraderPreferences>
  const validIds = new Set<NarrativeId>(NARRATIVE_CATALOG.map(n => n.id))

  let pinnedNarrativeIds = defaults.pinnedNarrativeIds
  if (Array.isArray(candidate.pinnedNarrativeIds)) {
    const deduped: NarrativeId[] = []
    for (const id of candidate.pinnedNarrativeIds) {
      if (typeof id === 'string' && validIds.has(id as NarrativeId) && !deduped.includes(id as NarrativeId)) {
        deduped.push(id as NarrativeId)
      }
      if (deduped.length >= MAX_PINNED_NARRATIVES) break
    }
    if (deduped.length >= MIN_PINNED_NARRATIVES) {
      pinnedNarrativeIds = deduped
    }
  }

  const enabledTokensByNarrative = { ...defaults.enabledTokensByNarrative }
  if (candidate.enabledTokensByNarrative && typeof candidate.enabledTokensByNarrative === 'object') {
    for (const narrative of NARRATIVE_CATALOG) {
      const provided = candidate.enabledTokensByNarrative[narrative.id]
      if (Array.isArray(provided)) {
        const validSet = new Set(narrative.symbols)
        const filtered = provided.filter(
          (sym, idx) => typeof sym === 'string' && validSet.has(sym) && provided.indexOf(sym) === idx,
        )
        if (filtered.length > 0) {
          // If retired non-Demo symbols were stripped, top up smoothly with default live Demo pairs.
          if (filtered.length < provided.length) {
            const migrated = [...filtered]
            for (const sym of narrative.symbols) {
              if (migrated.length >= 3) break
              if (!migrated.includes(sym)) migrated.push(sym)
            }
            enabledTokensByNarrative[narrative.id] = migrated
          } else {
            enabledTokensByNarrative[narrative.id] = filtered
          }
        }
      }
    }
  }

  const language: LanguageCode = candidate.language === 'id' ? 'id' : 'en'
  const defaultNotionalUsd = sanitizeNotionalUsd(candidate.defaultNotionalUsd)

  return {
    pinnedNarrativeIds,
    enabledTokensByNarrative,
    language,
    defaultNotionalUsd,
  }
}

export function togglePinnedNarrative(
  prefs: TraderPreferences,
  narrativeId: NarrativeId,
): { next: TraderPreferences; changed: boolean; reason?: 'min-limit' | 'max-limit' } {
  const isPinned = prefs.pinnedNarrativeIds.includes(narrativeId)
  if (isPinned) {
    if (prefs.pinnedNarrativeIds.length <= MIN_PINNED_NARRATIVES) {
      return { next: prefs, changed: false, reason: 'min-limit' }
    }
    return {
      next: {
        ...prefs,
        pinnedNarrativeIds: prefs.pinnedNarrativeIds.filter(id => id !== narrativeId),
      },
      changed: true,
    }
  }

  if (prefs.pinnedNarrativeIds.length >= MAX_PINNED_NARRATIVES) {
    return { next: prefs, changed: false, reason: 'max-limit' }
  }

  return {
    next: {
      ...prefs,
      pinnedNarrativeIds: [...prefs.pinnedNarrativeIds, narrativeId],
    },
    changed: true,
  }
}

export function toggleNarrativeToken(
  prefs: TraderPreferences,
  narrativeId: NarrativeId,
  symbol: string,
): { next: TraderPreferences; changed: boolean; reason?: 'min-token' | 'invalid-symbol' } {
  const def = getNarrativeDefinition(narrativeId)
  if (!def.symbols.includes(symbol)) {
    return { next: prefs, changed: false, reason: 'invalid-symbol' }
  }

  const current = prefs.enabledTokensByNarrative[narrativeId] ?? []
  const isEnabled = current.includes(symbol)

  if (isEnabled) {
    if (current.length <= 1) {
      return { next: prefs, changed: false, reason: 'min-token' }
    }
    return {
      next: {
        ...prefs,
        enabledTokensByNarrative: {
          ...prefs.enabledTokensByNarrative,
          [narrativeId]: current.filter(item => item !== symbol),
        },
      },
      changed: true,
    }
  }

  // Keep canonical catalog ordering when re-enabling a symbol.
  const updatedSet = new Set([...current, symbol])
  const ordered = def.symbols.filter(s => updatedSet.has(s))

  return {
    next: {
      ...prefs,
      enabledTokensByNarrative: {
        ...prefs.enabledTokensByNarrative,
        [narrativeId]: ordered,
      },
    },
    changed: true,
  }
}
