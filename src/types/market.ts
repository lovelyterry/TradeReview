export interface StockQuote {
  symbol: string;
  name?: string | null;
  price: number;
  previousClose?: number | null;
  changePercent?: number | null;
  currency?: string | null;
  marketState?: string | null;
}

export interface OptionQuoteRequest {
  symbol: string;
  underlying: string;
  expiryDate: string;
  strike: number;
  side: 'CALL' | 'PUT' | string;
}

export interface OptionQuote {
  symbol: string;
  price?: number | null;
  bid?: number | null;
  ask?: number | null;
  impliedVolatility?: number | null;
  openInterest?: number | null;
  volume?: number | null;
  inTheMoney?: boolean | null;
}

export interface HistoryCandle {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number | null;
}

export interface HistoryMeta {
  timezone?: string | null;
  utcOffsetSeconds?: number | null;
}

export interface IncomeRowDto {
  period: string;
  totalRevenue?: number | null;
  grossProfit?: number | null;
  operatingIncome?: number | null;
  netIncome?: number | null;
}

export interface BalanceRowDto {
  period: string;
  totalAssets?: number | null;
  totalLiabilities?: number | null;
  totalEquity?: number | null;
  cash?: number | null;
  longTermDebt?: number | null;
}

export interface CashflowRowDto {
  period: string;
  operatingCashflow?: number | null;
  capitalExpenditures?: number | null;
  freeCashFlow?: number | null;
}

export interface SearchResultItem {
  symbol: string;
  name?: string | null;
  exchange?: string | null;
  kind: string;
}

export interface OptionContractItem {
  contractSymbol?: string | null;
  side: 'CALL' | 'PUT' | string;
  strike: number;
  expirationDate: string;
  price?: number | null;
  bid?: number | null;
  ask?: number | null;
  volume?: number | null;
  openInterest?: number | null;
  impliedVolatility?: number | null;
  inTheMoney?: boolean | null;
}

export interface OptionChainFull {
  symbol: string;
  expirations: string[];
  selectedExpiry?: string | null;
  calls: OptionContractItem[];
  puts: OptionContractItem[];
}

export interface MajorHolderItem {
  category: string;
  value?: number | null;
}

export interface InstitutionalHolderItem {
  holder: string;
  shares?: number | null;
  dateReported: string;
  pctHeld?: number | null;
}

export interface HoldersData {
  majorHolders: MajorHolderItem[];
  institutionalHolders: InstitutionalHolderItem[];
}

export interface CorporateActionItem {
  kind: string;
  date: string;
  detail: string;
}

export interface QuarterlyFinancials {
  incomeStatements: IncomeRowDto[];
  balanceSheets: BalanceRowDto[];
  cashflows: CashflowRowDto[];
}

export interface EarningsQuarterEpsItem {
  period: string;
  actual?: number | null;
  estimate?: number | null;
}

export interface EarningsQuarterItem {
  period: string;
  revenue?: number | null;
  earnings?: number | null;
}

export interface UpgradeDowngradeItem {
  date: string;
  firm?: string | null;
  fromGrade?: string | null;
  toGrade?: string | null;
  action?: string | null;
}

export interface EsgScoresItem {
  environmental?: number | null;
  social?: number | null;
  governance?: number | null;
}

export interface EsgInvolvementItem {
  category: string;
  score?: number | null;
}

export interface EarningsYearItem {
  year: string;
  revenue?: number | null;
  earnings?: number | null;
}

export interface EarningsTrendItem {
  period: string;
  growth?: number | null;
  epsAvg?: number | null;
  epsLow?: number | null;
  epsHigh?: number | null;
  numAnalysts?: number | null;
}

export interface RecommendationHistoryItem {
  period: string;
  strongBuy?: number | null;
  buy?: number | null;
  hold?: number | null;
  sell?: number | null;
  strongSell?: number | null;
}

export interface ShareCountItem {
  date: string;
  shares: number;
}

export interface EarningsData {
  yearlyEarnings: EarningsYearItem[];
  quarterlyEarnings: EarningsQuarterItem[];
  quarterlyEps: EarningsQuarterEpsItem[];
}

export interface EsgData {
  esg?: EsgScoresItem | null;
  esgInvolvement: EsgInvolvementItem[];
}

export interface AnalysisAndEsg {
  yearlyEarnings: EarningsYearItem[];
  quarterlyEarnings: EarningsQuarterItem[];
  quarterlyEps: EarningsQuarterEpsItem[];
  earningsTrend: EarningsTrendItem[];
  recommendationsHistory: RecommendationHistoryItem[];
  upgradesDowngrades: UpgradeDowngradeItem[];
  sharesHistory: ShareCountItem[];
  quarterlySharesHistory: ShareCountItem[];
  esg?: EsgScoresItem | null;
  esgInvolvement: EsgInvolvementItem[];
}

export interface InsiderTransactionItem {
  insider: string;
  position: string;
  transactionType: string;
  shares?: number | null;
  value?: number | null;
  date: string;
}

export interface InsiderRosterItem {
  name: string;
  position: string;
  mostRecentTransaction: string;
  latestTransactionDate: string;
  sharesOwnedDirectly?: number | null;
}

export interface NetInsiderActivityItem {
  period: string;
  buyShares?: number | null;
  buyCount?: number | null;
  sellShares?: number | null;
  sellCount?: number | null;
  netShares?: number | null;
}

export interface InsiderAndFunds {
  insiderTransactions: InsiderTransactionItem[];
  insiderRoster: InsiderRosterItem[];
  netActivity?: NetInsiderActivityItem | null;
  mutualFundHolders: InstitutionalHolderItem[];
}

export interface StreamQuotePayload {
  symbol: string;
  price: number;
  ts: number;
  volume?: number | null;
}

export interface ScreenerItem {
  symbol: string;
  name?: string | null;
  exchange?: string | null;
  price?: number | null;
  changePercent?: number | null;
  volume?: number | null;
  marketCap?: number | null;
}

export interface CompanyFundamentals {
  symbol: string;
  name?: string | null;
  sector?: string | null;
  industry?: string | null;
  website?: string | null;
  summary?: string | null;
  isin?: string | null;
  currentPrice?: number | null;
  previousClose?: number | null;
  currency?: string | null;
  marketCap?: number | null;
  sharesOutstanding?: number | null;
  peTrailing?: number | null;
  epsTrailing?: number | null;
  dividendPerShareForward?: number | null;
  dividendYield?: number | null;
  dividendYieldForward?: number | null;
  fiftyTwoWeekHigh?: number | null;
  fiftyTwoWeekLow?: number | null;
  fiftyDayAvg?: number | null;
  twoHundredDayAvg?: number | null;
  beta?: number | null;
  averageVolume3m?: number | null;
  exDividendDate?: string | null;
  dividendPaymentDate?: string | null;
  earningsDates: string[];
  targetMeanPrice?: number | null;
  targetHighPrice?: number | null;
  targetLowPrice?: number | null;
  analystCount?: number | null;
  recommendationMean?: number | null;
  recommendationText?: string | null;
  strongBuy?: number | null;
  buy?: number | null;
  hold?: number | null;
  sell?: number | null;
  strongSell?: number | null;
  incomeStatements: IncomeRowDto[];
  balanceSheets: BalanceRowDto[];
  cashflows: CashflowRowDto[];
}
