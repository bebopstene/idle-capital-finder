import type { ChainSlug } from "@/lib/chains"

export type Source = "zerion" | "alchemy" | "defillama" | "snapshot"
export type ChainStatus = "ok" | "partial" | "unsupported" | "error"
export type Category = "stable" | "bluechip" | "yielding" | "altcoin"
export type Risk = "Basso" | "Medio" | "Alto"
export type RiskMax = "Basso" | "Medio"

export type Wallet = {
  address: string
  /** nome ENS se l'utente l'ha inserito così */
  ens?: string
  label: string
  /** HMAC dell'indirizzo, l'unico identificativo usato in analytics */
  hash: string
}

export type Balance = {
  /** `${wallet}|${tokenKey}` */
  id: string
  tokenKey: string
  chain: ChainSlug
  address: string
  wallet: string
  symbol: string
  name: string
  quantity: number
  priceUsd: number
  valueUsd: number
  category: Category
  source: Source
  fetchedAt: string
}

export type PositionType = "Lending" | "LP" | "Staking" | "Reward" | "Bloccato" | "Deposito"

export type Position = {
  id: string
  protocol: string
  type: PositionType
  chain: ChainSlug
  wallet: string
  label: string
  valueUsd: number
  apy: number | null
  legs?: { symbol: string; valueUsd: number }[]
  /** prestiti: valore negativo nel totale */
  isDebt?: boolean
  source: Source
  fetchedAt: string
}

export type Opportunity = {
  id: string
  tokenKey: string
  chain: ChainSlug
  protocol: string
  project: string
  kind: string
  symbol: string
  apyBase: number
  apyReward: number
  apyMean30d: number | null
  /** APY usata per il calcolo: media 30 g se disponibile, altrimenti base + reward */
  apyTotal: number
  tvlUsd: number
  risk: Risk
  signals: string[]
  url: string
  source: "defillama"
  fetchedAt: string
}

export type ChainStatusMap = Record<ChainSlug, ChainStatus>

export type WalletBlock = {
  type: "wallet"
  wallet: Wallet
  balances: Balance[]
  positions: Position[]
  chainStatus: ChainStatusMap
  /** id Zerion dei token più pesanti (max 25): filtro per lo storico del valore */
  fungibleIds?: string[]
  error?: string
  source: Source
  fetchedAt: string
}

export type HistoryPeriod = "day" | "week" | "month" | "year" | "max"

export type HistoryResponse = {
  period: HistoryPeriod
  /** [unix seconds, USD], somma dei wallet */
  points: [number, number][]
  /** wallet senza storico (fallback Alchemy o errore) */
  missing: number
  demo?: boolean
}

export type OpportunitiesBlock = {
  type: "opportunities"
  /** tokenKey → fino a 3 opportunità a rischio basso + fino a 3 a rischio medio */
  byToken: Record<string, Opportunity[]>
  fetchedAt: string
  error?: string
}

export type SummaryBlock = {
  type: "summary"
  totals: { totalUsd: number; workingUsd: number; idleUsd: number; otherUsd: number }
  idleUsd: number
  yieldRange: [number, number] | null
  fetchedAt: string
  demo: boolean
}

export type ErrorBlock = { type: "error"; field?: string; message: string }

export type StreamBlock = WalletBlock | OpportunitiesBlock | SummaryBlock | ErrorBlock
