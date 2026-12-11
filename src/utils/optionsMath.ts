import type { OptionContractItem } from '@/composables/useQuotes';

export interface OptionGreeks {
  delta: number | null;
  gamma: number | null;
  theta: number | null; // 每日时间衰减
  vega: number | null;  // 每 1% IV 变动
  vanna: number | null; // 每 1% IV 变动对 Delta 的影响
  charm: number | null; // 每日 Delta 衰减
  volga: number | null; // 每 1% IV 变动对 Vega 的影响
  intrinsic: number | null;
  timeValue: number | null;
  breakeven: number | null;
  leverage: number | null;              // 有效杠杆 (Lambda / Omega)
  premiumPct: number | null;            // 溢价率: |BE - Spot| / Spot (%)
  spreadPct: number | null;             // 买卖价差率: (Ask - Bid) / Mid (%)
  sellerAnnualizedYieldPct: number | null; // 卖方年化收益 (%)
  potPct: number | null;                // 触及概率 PoT (%)
}

export interface ExpectedMoveSummary {
  atmStrike: number | null;
  atmIv: number | null;         // 0.624 => 62.40%
  expectedMove: number | null;  // ±10.00
  expectedMovePct: number | null;
}

export interface MaxPainResult {
  strike: number;
  totalPayout: number;
}

const SQRT_2PI = Math.sqrt(2 * Math.PI);

function normPdf(x: number): number {
  return Math.exp(-0.5 * x * x) / SQRT_2PI;
}

/**
 * Abramowitz & Stegun 7.1.26 标准正态分布累计概率函数 (误差 < 7.5e-8)
 */
function normCdf(x: number): number {
  const sign = x < 0 ? -1 : 1;
  const absX = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * absX);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t +
      0.254829592) *
      t) *
      Math.exp(-absX * absX);
  return 0.5 * (1 + sign * y);
}

const ET_DATE_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

function parseYmdUtcDay(ymd: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

/**
 * 计算到期剩余自然日天数 (按美东交易日历基准，0 表示今日到期)
 */
export function calcDteDays(exp: string): number {
  const targetDay = parseYmdUtcDay(exp);
  if (targetDay == null) return 0;
  const etTodayStr = ET_DATE_FMT.format(new Date());
  const todayDay = parseYmdUtcDay(etTodayStr);
  if (todayDay == null) return 0;
  return Math.max(0, Math.round((targetDay - todayDay) / 86400000));
}

/**
 * 判断美股期权到期日是否为周度期权 (Weekly):
 * 标准月度期权为每月第三个周五 (日期 15~21 且为周五)，其余均标记为 W
 */
export function isWeeklyExpiration(exp: string): boolean {
  const parts = exp.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return false;
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  const dow = dt.getDay(); // 5 = Friday
  const isThirdFriday = dow === 5 && d >= 15 && d <= 21;
  return !isThirdFriday;
}

/**
 * 格式化到期日标签：当年显示 MM/DD，跨年显示 YY/MM/DD
 */
export function formatExpiryShort(exp: string): string {
  const parts = exp.split('-');
  if (parts.length !== 3) return exp;
  const curYear = String(new Date().getFullYear());
  return parts[0] === curYear ? `${parts[1]}/${parts[2]}` : `${parts[0].slice(2)}/${parts[1]}/${parts[2]}`;
}

/**
 * 格式化期权张数：>= 10000 显示 "X.XX万张"，否则千分位 "X,XXX张"
 */
export function formatContractCount(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return '0张';
  if (count >= 100_000_000) return `${(count / 100_000_000).toFixed(2)}亿张`;
  if (count >= 10_000) return `${(count / 10_000).toFixed(2)}万张`;
  return `${Math.round(count).toLocaleString('en-US')}张`;
}

/**
 * 紧凑格式化数量（表格单元格内使用）
 */
export function formatCompactInt(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '-';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 10_000).toFixed(2)}万`;
  return Math.round(n).toLocaleString('en-US');
}

/**
 * 估算单张合约的参考价格（优先买卖中价，否则最新成交价）
 */
export function getContractMidOrLast(c?: OptionContractItem | null): number | null {
  if (!c) return null;
  if (c.bid != null && c.ask != null && c.bid > 0 && c.ask > 0) {
    return (c.bid + c.ask) / 2;
  }
  if (c.price != null && c.price > 0) return c.price;
  if (c.ask != null && c.ask > 0) return c.ask;
  if (c.bid != null && c.bid > 0) return c.bid;
  return null;
}

/**
 * Black-Scholes 欧式期权一阶/二阶希腊字母与合约衍生指标
 */
export function calcBlackScholesGreeks(params: {
  spot: number | null;
  strike: number;
  dteDays: number;
  iv: number | null | undefined;
  side: 'CALL' | 'PUT' | string;
  optionPrice?: number | null;
  bid?: number | null;
  ask?: number | null;
  riskFreeRate?: number;
}): OptionGreeks {
  const { spot, strike, dteDays, iv, side, optionPrice, bid, ask, riskFreeRate = 0.043 } = params;
  const isCall = String(side).toUpperCase() === 'CALL';

  const intrinsic =
    spot != null && Number.isFinite(spot)
      ? Math.max(0, isCall ? spot - strike : strike - spot)
      : null;

  const refPrice = optionPrice != null && Number.isFinite(optionPrice) ? optionPrice : null;
  const timeValue =
    intrinsic != null && refPrice != null ? Math.max(0, refPrice - intrinsic) : null;
  const breakeven =
    refPrice != null ? (isCall ? strike + refPrice : Math.max(0, strike - refPrice)) : null;

  const premiumPct =
    breakeven != null && spot != null && spot > 0
      ? (Math.abs(breakeven - spot) / spot) * 100
      : null;

  const spreadPct =
    bid != null && ask != null && bid > 0 && ask >= bid
      ? ((ask - bid) / ((ask + bid) / 2)) * 100
      : null;

  const effectiveDte = Math.max(dteDays, 1);
  let sellerAnnualizedYieldPct: number | null = null;
  if (isCall) {
    // 备兑 Call 年化时间价值收益
    if (timeValue != null && spot != null && spot > 0) {
      sellerAnnualizedYieldPct = (timeValue / spot) * (365 / effectiveDte) * 100;
    }
  } else {
    // 现金担保 Put 年化权利金收益
    if (refPrice != null && strike > 0) {
      sellerAnnualizedYieldPct = (refPrice / strike) * (365 / effectiveDte) * 100;
    }
  }

  if (
    spot == null ||
    !Number.isFinite(spot) ||
    spot <= 0 ||
    strike <= 0 ||
    iv == null ||
    !Number.isFinite(iv) ||
    iv <= 0.0001
  ) {
    return {
      delta: null,
      gamma: null,
      theta: null,
      vega: null,
      vanna: null,
      charm: null,
      volga: null,
      intrinsic,
      timeValue,
      breakeven,
      leverage: null,
      premiumPct,
      spreadPct,
      sellerAnnualizedYieldPct,
      potPct: null
    };
  }

  // 当日到期按最少 0.25 交易日估算，避免除零
  const T = Math.max(dteDays, 0.25) / 365;
  const sqrtT = Math.sqrt(T);
  const sigma = iv;
  const r = riskFreeRate;

  const d1 = (Math.log(spot / strike) + (r + 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
  const d2 = d1 - sigma * sqrtT;
  const pdfD1 = normPdf(d1);

  const delta = isCall ? normCdf(d1) : normCdf(d1) - 1;
  const gamma = pdfD1 / (spot * sigma * sqrtT);
  const vega = (spot * pdfD1 * sqrtT) / 100; // per 1% IV
  const thetaAnnual = isCall
    ? -(spot * pdfD1 * sigma) / (2 * sqrtT) - r * strike * Math.exp(-r * T) * normCdf(d2)
    : -(spot * pdfD1 * sigma) / (2 * sqrtT) + r * strike * Math.exp(-r * T) * normCdf(-d2);
  const theta = thetaAnnual / 365;

  // 二阶希腊字母
  const vanna = (-(pdfD1 * d2) / sigma) / 100; // per 1% IV move
  const charmAnnual = -(pdfD1 * (2 * r * T - d2 * sigma * sqrtT)) / (2 * T * sigma * sqrtT);
  const charm = charmAnnual / 365; // per calendar day
  const volga = (vega * d1 * d2) / sigma / 100; // per 1% IV move

  const leverage =
    refPrice != null && refPrice > 0.005 ? Math.abs(delta * (spot / refPrice)) : null;
  // 触及概率 (PoT)：实值期权按 100%，虚值期权按风险中性 2 * N(±d2) 近似
  const isItm = isCall ? spot >= strike : spot <= strike;
  const potPct = isItm
    ? 100
    : Math.min(100, Math.max(0, 2 * normCdf(isCall ? d2 : -d2) * 100));

  return {
    delta: Number.isFinite(delta) ? delta : null,
    gamma: Number.isFinite(gamma) ? gamma : null,
    theta: Number.isFinite(theta) ? theta : null,
    vega: Number.isFinite(vega) ? vega : null,
    vanna: Number.isFinite(vanna) ? vanna : null,
    charm: Number.isFinite(charm) ? charm : null,
    volga: Number.isFinite(volga) ? volga : null,
    intrinsic,
    timeValue,
    breakeven,
    leverage: leverage != null && Number.isFinite(leverage) ? leverage : null,
    premiumPct: premiumPct != null && Number.isFinite(premiumPct) ? premiumPct : null,
    spreadPct: spreadPct != null && Number.isFinite(spreadPct) ? spreadPct : null,
    sellerAnnualizedYieldPct:
      sellerAnnualizedYieldPct != null && Number.isFinite(sellerAnnualizedYieldPct)
        ? sellerAnnualizedYieldPct
        : null,
    potPct: Number.isFinite(potPct) ? potPct : null
  };
}

/**
 * 计算当前到期日的平值隐含波动率 (ATM IV) 及预期波动幅度 (Expected Move)
 * 参考富途展示：如 62.40% (±10.00)
 */
export function calcExpectedMove(
  spot: number | null,
  calls: OptionContractItem[],
  puts: OptionContractItem[],
  dteDays: number
): ExpectedMoveSummary {
  if (spot == null || !Number.isFinite(spot) || spot <= 0) {
    return { atmStrike: null, atmIv: null, expectedMove: null, expectedMovePct: null };
  }

  const strikes = new Set<number>();
  const callMap = new Map<number, OptionContractItem>();
  const putMap = new Map<number, OptionContractItem>();
  for (const c of calls) {
    strikes.add(c.strike);
    callMap.set(c.strike, c);
  }
  for (const p of puts) {
    strikes.add(p.strike);
    putMap.set(p.strike, p);
  }

  if (strikes.size === 0) {
    return { atmStrike: null, atmIv: null, expectedMove: null, expectedMovePct: null };
  }

  let atmStrike: number | null = null;
  let minDiff = Infinity;
  for (const s of strikes) {
    const diff = Math.abs(s - spot);
    if (diff < minDiff) {
      minDiff = diff;
      atmStrike = s;
    }
  }

  if (atmStrike == null) {
    return { atmStrike: null, atmIv: null, expectedMove: null, expectedMovePct: null };
  }

  const atmCall = callMap.get(atmStrike);
  const atmPut = putMap.get(atmStrike);

  const ivList: number[] = [];
  if (atmCall?.impliedVolatility != null && atmCall.impliedVolatility > 0.01 && atmCall.impliedVolatility < 10) {
    ivList.push(atmCall.impliedVolatility);
  }
  if (atmPut?.impliedVolatility != null && atmPut.impliedVolatility > 0.01 && atmPut.impliedVolatility < 10) {
    ivList.push(atmPut.impliedVolatility);
  }
  let atmIv = ivList.length > 0 ? ivList.reduce((a, b) => a + b, 0) / ivList.length : null;

  // 预期波动优先用 ATM 跨式价格 * 0.85（业内常用实盘估算），否则回退到 IV 公式
  const callRef = getContractMidOrLast(atmCall);
  const putRef = getContractMidOrLast(atmPut);
  const effectiveDays = Math.max(dteDays, 0.5);
  const sqrtT = Math.sqrt(effectiveDays / 365);
  let expectedMove: number | null = null;
  if (callRef != null && putRef != null) {
    expectedMove = (callRef + putRef) * 0.85;
    // 若数据源返回盘前占位极小 IV (<3%) 或缺失，用 ATM 跨式价格反推隐含波动率保持一致
    if ((atmIv == null || atmIv < 0.03) && spot > 0 && sqrtT > 0) {
      const implied = expectedMove / (spot * sqrtT);
      if (Number.isFinite(implied) && implied > 0.01 && implied < 10) {
        atmIv = implied;
      }
    }
  } else if (atmIv != null) {
    expectedMove = spot * atmIv * sqrtT;
  }

  const expectedMovePct =
    expectedMove != null && spot > 0 ? (expectedMove / spot) * 100 : null;

  return { atmStrike, atmIv, expectedMove, expectedMovePct };
}

/**
 * 计算 Max Pain（最大痛点行权价）：O(N log N) 前缀和实现
 */
export function calcMaxPain(
  calls: OptionContractItem[],
  puts: OptionContractItem[]
): MaxPainResult | null {
  const callOiByStrike = new Map<number, number>();
  const putOiByStrike = new Map<number, number>();
  const strikeSet = new Set<number>();
  let totalPutOi = 0;
  let totalPutWeighted = 0;
  let hasAnyOi = false;

  for (const c of calls) {
    strikeSet.add(c.strike);
    const oi = c.openInterest ?? 0;
    if (oi > 0) {
      hasAnyOi = true;
      callOiByStrike.set(c.strike, (callOiByStrike.get(c.strike) ?? 0) + oi);
    }
  }
  for (const p of puts) {
    strikeSet.add(p.strike);
    const oi = p.openInterest ?? 0;
    if (oi > 0) {
      hasAnyOi = true;
      putOiByStrike.set(p.strike, (putOiByStrike.get(p.strike) ?? 0) + oi);
      totalPutOi += oi;
      totalPutWeighted += p.strike * oi;
    }
  }

  const strikes = Array.from(strikeSet).sort((a, b) => a - b);
  if (strikes.length === 0 || !hasAnyOi) return null;

  let callOiPrefix = 0;
  let callWeightedPrefix = 0;
  let putOiSuffix = totalPutOi;
  let putWeightedSuffix = totalPutWeighted;

  let bestStrike = strikes[0];
  let minPayout = Infinity;

  for (const settle of strikes) {
    // 先从后缀中移除当前行权价上的 Put（因为 settle == p.strike 时内在价值为 0）
    const pOi = putOiByStrike.get(settle) ?? 0;
    if (pOi > 0) {
      putOiSuffix -= pOi;
      putWeightedSuffix -= settle * pOi;
    }

    const callPayout = (settle * callOiPrefix - callWeightedPrefix) * 100;
    const putPayout = (putWeightedSuffix - settle * putOiSuffix) * 100;
    const payout = callPayout + putPayout;

    if (payout < minPayout) {
      minPayout = payout;
      bestStrike = settle;
    }

    // 再把当前行权价上的 Call 累加到前缀，供更高结算价使用
    const cOi = callOiByStrike.get(settle) ?? 0;
    if (cOi > 0) {
      callOiPrefix += cOi;
      callWeightedPrefix += settle * cOi;
    }
  }

  return { strike: bestStrike, totalPayout: minPayout };
}

export interface GexStrikePoint {
  strike: number;
  callGex: number; // 百万美元 ($M per 1% spot move)
  putGex: number;  // 百万美元 (负值)
  netGex: number;  // callGex + putGex
  netDex: number;  // 百万美元 (净 Delta 敞口)
}

export interface GammaExposureSummary {
  callWall: number | null;
  callWallOi: number;
  putWall: number | null;
  putWallOi: number;
  totalNetGex: number; // $M per 1% move
  totalNetDex: number; // $M Delta exposure
  gammaFlip: number | null;
  perStrike: GexStrikePoint[];
}

/**
 * 计算 Call Wall、Put Wall、Gamma Flip 及做市商视角 Gamma/Delta 敞口分布
 */
export function calcGammaExposure(
  spot: number | null,
  calls: OptionContractItem[],
  puts: OptionContractItem[],
  dteDays: number
): GammaExposureSummary {
  let callWall: number | null = null;
  let callWallOi = 0;
  let putWall: number | null = null;
  let putWallOi = 0;

  const map = new Map<number, { calls: OptionContractItem[]; puts: OptionContractItem[] }>();
  const callOiByStrike = new Map<number, number>();
  const putOiByStrike = new Map<number, number>();
  for (const c of calls) {
    const oi = c.openInterest ?? 0;
    const totalCallOi = (callOiByStrike.get(c.strike) ?? 0) + oi;
    callOiByStrike.set(c.strike, totalCallOi);
    if (totalCallOi > callWallOi) {
      callWallOi = totalCallOi;
      callWall = c.strike;
    }
    let entry = map.get(c.strike);
    if (!entry) {
      entry = { calls: [], puts: [] };
      map.set(c.strike, entry);
    }
    entry.calls.push(c);
  }
  for (const p of puts) {
    const oi = p.openInterest ?? 0;
    const totalPutOi = (putOiByStrike.get(p.strike) ?? 0) + oi;
    putOiByStrike.set(p.strike, totalPutOi);
    if (totalPutOi > putWallOi) {
      putWallOi = totalPutOi;
      putWall = p.strike;
    }
    let entry = map.get(p.strike);
    if (!entry) {
      entry = { calls: [], puts: [] };
      map.set(p.strike, entry);
    }
    entry.puts.push(p);
  }

  if (spot == null || !Number.isFinite(spot) || spot <= 0) {
    return {
      callWall,
      callWallOi,
      putWall,
      putWallOi,
      totalNetGex: 0,
      totalNetDex: 0,
      gammaFlip: null,
      perStrike: []
    };
  }

  const strikes = Array.from(map.keys()).sort((a, b) => a - b);
  const T = Math.max(dteDays, 0.25) / 365;
  const sqrtT = Math.sqrt(T);
  const r = 0.043;
  const gexScale = (100 * spot * spot * 0.01) / 1_000_000;
  const dexScale = (100 * spot) / 1_000_000;
  let totalNetGex = 0;
  let totalNetDex = 0;
  const perStrike: GexStrikePoint[] = [];

  for (const strike of strikes) {
    const pair = map.get(strike)!;
    const logMoneyness = Math.log(spot / strike);
    let callGex = 0;
    let putGex = 0;
    let netDex = 0;

    for (const c of pair.calls) {
      const oi = c.openInterest ?? 0;
      const sigma = c.impliedVolatility;
      if (oi > 0 && sigma != null && Number.isFinite(sigma) && sigma > 0.0001) {
        const sigmaSqrtT = sigma * sqrtT;
        const d1 = (logMoneyness + (r + 0.5 * sigma * sigma) * T) / sigmaSqrtT;
        const gamma = normPdf(d1) / (spot * sigmaSqrtT);
        const delta = normCdf(d1);
        if (Number.isFinite(gamma)) callGex += gamma * oi * gexScale;
        if (Number.isFinite(delta)) netDex += delta * oi * dexScale;
      }
    }

    for (const p of pair.puts) {
      const oi = p.openInterest ?? 0;
      const sigma = p.impliedVolatility;
      if (oi > 0 && sigma != null && Number.isFinite(sigma) && sigma > 0.0001) {
        const sigmaSqrtT = sigma * sqrtT;
        const d1 = (logMoneyness + (r + 0.5 * sigma * sigma) * T) / sigmaSqrtT;
        const gamma = normPdf(d1) / (spot * sigmaSqrtT);
        const delta = normCdf(d1) - 1;
        if (Number.isFinite(gamma)) putGex -= gamma * oi * gexScale;
        if (Number.isFinite(delta)) netDex += delta * oi * dexScale;
      }
    }

    const netGex = callGex + putGex;
    totalNetGex += netGex;
    totalNetDex += netDex;
    perStrike.push({ strike, callGex, putGex, netGex, netDex });
  }

  // 扫描现价 ±30% 区间，计算总 Net GEX 穿越 0 的 Gamma Flip 临界股价（预计算常量 + 48 步粗扫 + 二分精修）
  const precomputedContracts: { strike: number; sigmaSqrtT: number; drift: number; signedOi: number }[] = [];
  let hasCall = false;
  let hasPut = false;
  for (const c of calls) {
    const oi = c.openInterest ?? 0;
    const sigma = c.impliedVolatility;
    if (oi > 0 && sigma != null && sigma > 0.005) {
      hasCall = true;
      const sigmaSqrtT = sigma * sqrtT;
      precomputedContracts.push({
        strike: c.strike,
        sigmaSqrtT,
        drift: (r + 0.5 * sigma * sigma) * T,
        signedOi: oi
      });
    }
  }
  for (const p of puts) {
    const oi = p.openInterest ?? 0;
    const sigma = p.impliedVolatility;
    if (oi > 0 && sigma != null && sigma > 0.005) {
      hasPut = true;
      const sigmaSqrtT = sigma * sqrtT;
      precomputedContracts.push({
        strike: p.strike,
        sigmaSqrtT,
        drift: (r + 0.5 * sigma * sigma) * T,
        signedOi: -oi
      });
    }
  }

  let gammaFlip: number | null = null;
  if (hasCall && hasPut) {
    const evalNetGex = (testSpot: number): number => {
      let sum = 0;
      for (let i = 0; i < precomputedContracts.length; i++) {
        const item = precomputedContracts[i];
        const d1 = (Math.log(testSpot / item.strike) + item.drift) / item.sigmaSqrtT;
        const gamma = normPdf(d1) / (testSpot * item.sigmaSqrtT);
        sum += gamma * item.signedOi;
      }
      return sum;
    };

    const scanSteps = 48;
    const low = spot * 0.7;
    const high = spot * 1.3;
    const step = (high - low) / scanSteps;
    let prevPrice = low;
    let prevVal = evalNetGex(low);
    let bestBracket: [number, number, number, number] | null = null;
    let bestDist = Infinity;

    for (let i = 1; i <= scanSteps; i++) {
      const curPrice = low + step * i;
      const curVal = evalNetGex(curPrice);
      if ((prevVal <= 0 && curVal >= 0) || (prevVal >= 0 && curVal <= 0)) {
        const midApprox = 0.5 * (prevPrice + curPrice);
        const dist = Math.abs(midApprox - spot);
        if (dist < bestDist) {
          bestDist = dist;
          bestBracket = [prevPrice, curPrice, prevVal, curVal];
        }
      }
      prevPrice = curPrice;
      prevVal = curVal;
    }

    if (bestBracket) {
      let [lo, hi, loVal, hiVal] = bestBracket;
      for (let iter = 0; iter < 6; iter++) {
        const mid = 0.5 * (lo + hi);
        const midVal = evalNetGex(mid);
        if (Math.abs(midVal) < 1e-9) {
          lo = hi = mid;
          break;
        }
        if ((loVal <= 0 && midVal >= 0) || (loVal >= 0 && midVal <= 0)) {
          hi = mid;
          hiVal = midVal;
        } else {
          lo = mid;
          loVal = midVal;
        }
      }
      const denom = Math.abs(hiVal - loVal);
      const frac = denom > 1e-12 ? Math.abs(loVal) / denom : 0.5;
      gammaFlip = lo + frac * (hi - lo);
    }
  }

  return {
    callWall,
    callWallOi,
    putWall,
    putWallOi,
    totalNetGex,
    totalNetDex,
    gammaFlip,
    perStrike
  };
}

/**
 * Black-Scholes 欧式期权理论价格（用于 T+0 盈亏曲线）
 */
export function calcBlackScholesPrice(params: {
  spot: number;
  strike: number;
  timeYears: number;
  iv: number;
  side: 'CALL' | 'PUT' | string;
  riskFreeRate?: number;
}): number {
  const { spot, strike, timeYears, iv, side, riskFreeRate = 0.043 } = params;
  const isCall = String(side).toUpperCase() === 'CALL';
  if (!Number.isFinite(spot) || spot <= 0 || !Number.isFinite(strike) || strike <= 0) {
    return 0;
  }
  if (timeYears <= 1e-6) {
    return Math.max(0, isCall ? spot - strike : strike - spot);
  }
  const disc = Math.exp(-riskFreeRate * timeYears);
  if (iv <= 1e-4) {
    return Math.max(0, isCall ? spot - strike * disc : strike * disc - spot);
  }
  const sqrtT = Math.sqrt(timeYears);
  const d1 = (Math.log(spot / strike) + (riskFreeRate + 0.5 * iv * iv) * timeYears) / (iv * sqrtT);
  const d2 = d1 - iv * sqrtT;
  if (isCall) {
    return Math.max(0, spot * normCdf(d1) - strike * disc * normCdf(d2));
  }
  return Math.max(0, strike * disc * normCdf(-d2) - spot * normCdf(-d1));
}

export interface PayoffCurveResult {
  prices: number[];
  expiryPnl: number[]; // 每张合约 (100股) 到期盈亏 ($)
  t0Pnl: number[];     // 每张合约 (100股) 当前 T+0 理论盈亏 ($)
  breakeven: number;
  maxProfit: number | null; // null 表示理论上无限
  maxLoss: number | null;   // null 表示理论上无限
  popPct: number | null;    // 到期盈利概率估算 (%)
}

/**
 * 计算单腿期权（1张=100股）到期与 T+0 盈亏曲线、最大盈亏与到期胜率估算 (PoP)
 */
export function calcPayoffCurve(params: {
  spot: number;
  strike: number;
  dteDays: number;
  iv: number | null | undefined;
  side: 'CALL' | 'PUT' | string;
  premium: number;
  isLong: boolean;
  riskFreeRate?: number;
}): PayoffCurveResult {
  const { spot, strike, dteDays, iv, side, premium, isLong, riskFreeRate = 0.043 } = params;
  const isCall = String(side).toUpperCase() === 'CALL';
  const dir = isLong ? 1 : -1;
  const sigma = iv != null && iv > 0.01 && iv < 10 ? iv : 0.35;
  const T = Math.max(dteDays, 0.25) / 365;

  const breakeven = isCall ? strike + premium : Math.max(0, strike - premium);

  // 价格采样区间：覆盖现价、行权价、盈亏平衡点及 ±18% 区间
  const anchorLow = Math.min(spot, strike, breakeven);
  const anchorHigh = Math.max(spot, strike, breakeven);
  const minP = Math.max(0.5, anchorLow * 0.84);
  const maxP = anchorHigh * 1.16;
  const steps = 48;
  const stepSize = (maxP - minP) / steps;

  const prices: number[] = [];
  const expiryPnl: number[] = [];
  const t0Pnl: number[] = [];

  for (let i = 0; i <= steps; i++) {
    const p = Number((minP + stepSize * i).toFixed(2));
    const intrinsic = Math.max(0, isCall ? p - strike : strike - p);
    const expVal = (intrinsic - premium) * 100 * dir;
    const theo = calcBlackScholesPrice({
      spot: p,
      strike,
      timeYears: T,
      iv: sigma,
      side,
      riskFreeRate
    });
    const t0Val = (theo - premium) * 100 * dir;
    prices.push(p);
    expiryPnl.push(Number(expVal.toFixed(2)));
    t0Pnl.push(Number(t0Val.toFixed(2)));
  }

  let maxProfit: number | null = null;
  let maxLoss: number | null = null;
  if (isLong) {
    maxLoss = -premium * 100;
    maxProfit = isCall ? null : Math.max(0, (strike - premium) * 100);
  } else {
    maxProfit = premium * 100;
    maxLoss = isCall ? null : -Math.max(0, (strike - premium) * 100);
  }

  // 基于对数正态分布估算到期价格超过/低于盈亏平衡点的概率 (PoP)
  let popPct: number | null = null;
  if (!isCall && breakeven <= 0) {
    popPct = isLong ? 0 : 100;
  } else if (spot > 0 && breakeven > 0 && sigma > 0) {
    const sqrtT = Math.sqrt(T);
    const z = (Math.log(spot / breakeven) + (riskFreeRate - 0.5 * sigma * sigma) * T) / (sigma * sqrtT);
    const probAboveBe = normCdf(z);
    // Long Call / Short Put 盈利条件为到期价 > BE；Long Put / Short Call 为到期价 < BE
    const winProb = (isCall && isLong) || (!isCall && !isLong) ? probAboveBe : 1 - probAboveBe;
    if (Number.isFinite(winProb)) {
      popPct = Math.max(0, Math.min(100, winProb * 100));
    }
  }

  return { prices, expiryPnl, t0Pnl, breakeven, maxProfit, maxLoss, popPct };
}

/**
 * 计算历史年化波动率 HV (基于收盘价对数收益率标准差 * sqrt(252))
 */
export function calcHistoricalVolatility(closes: number[], window: number): number | null {
  if (closes.length < window + 1) return null;
  const slice = closes.slice(-(window + 1));
  const returns: number[] = [];
  for (let i = 1; i < slice.length; i++) {
    if (slice[i - 1] > 0 && slice[i] > 0) {
      returns.push(Math.log(slice[i] / slice[i - 1]));
    }
  }
  if (returns.length < Math.max(5, Math.floor(window * 0.7))) return null;
  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance =
    returns.reduce((acc, r) => acc + (r - mean) * (r - mean), 0) / (returns.length - 1);
  const annualized = Math.sqrt(variance * 252);
  return Number.isFinite(annualized) ? annualized : null;
}

export interface Skew25DeltaResult {
  put25Iv: number;      // %
  call25Iv: number;     // %
  skewPts: number;      // Put25 IV - Call25 IV (百分点)
  label: string;
  tone: 'fear' | 'greed' | 'neutral';
}

/**
 * 轻量级 Black-Scholes Delta 计算（仅算 d1 与 normCdf，避免构建完整 15 字段 Greeks 对象）
 */
export function calcBlackScholesDelta(params: {
  spot: number | null;
  strike: number;
  dteDays: number;
  iv: number | null | undefined;
  side: 'CALL' | 'PUT' | string;
  riskFreeRate?: number;
}): number | null {
  const { spot, strike, dteDays, iv, side, riskFreeRate = 0.043 } = params;
  if (
    spot == null ||
    !Number.isFinite(spot) ||
    spot <= 0 ||
    strike <= 0 ||
    iv == null ||
    !Number.isFinite(iv) ||
    iv <= 0.0001
  ) {
    return null;
  }
  const T = Math.max(dteDays, 0.25) / 365;
  const sqrtT = Math.sqrt(T);
  const d1 = (Math.log(spot / strike) + (riskFreeRate + 0.5 * iv * iv) * T) / (iv * sqrtT);
  const cdfD1 = normCdf(d1);
  return String(side).toUpperCase() === 'CALL' ? cdfD1 : cdfD1 - 1;
}

/**
 * 计算 25-Delta 偏度 (25Δ Put IV - 25Δ Call IV)
 */
export function calc25DeltaSkew(
  spot: number | null,
  calls: OptionContractItem[],
  puts: OptionContractItem[],
  dteDays: number
): Skew25DeltaResult | null {
  if (spot == null || spot <= 0) return null;

  let bestCallIv: number | null = null;
  let bestCallDiff = Infinity;
  for (const c of calls) {
    if (c.impliedVolatility == null || c.impliedVolatility <= 0.02 || c.impliedVolatility >= 5) continue;
    const d = calcBlackScholesDelta({
      spot,
      strike: c.strike,
      dteDays,
      iv: c.impliedVolatility,
      side: 'CALL'
    });
    if (d == null) continue;
    const diff = Math.abs(d - 0.25);
    if (diff < bestCallDiff) {
      bestCallDiff = diff;
      bestCallIv = c.impliedVolatility * 100;
    }
  }

  let bestPutIv: number | null = null;
  let bestPutDiff = Infinity;
  for (const p of puts) {
    if (p.impliedVolatility == null || p.impliedVolatility <= 0.02 || p.impliedVolatility >= 5) continue;
    const d = calcBlackScholesDelta({
      spot,
      strike: p.strike,
      dteDays,
      iv: p.impliedVolatility,
      side: 'PUT'
    });
    if (d == null) continue;
    const diff = Math.abs(d + 0.25);
    if (diff < bestPutDiff) {
      bestPutDiff = diff;
      bestPutIv = p.impliedVolatility * 100;
    }
  }

  if (bestCallIv == null || bestPutIv == null || bestCallDiff > 0.2 || bestPutDiff > 0.2) {
    return null;
  }

  const skewPts = bestPutIv - bestCallIv;
  if (skewPts >= 3) {
    return { put25Iv: bestPutIv, call25Iv: bestCallIv, skewPts, label: 'Put 溢价偏高 · 防跌情绪重', tone: 'fear' };
  }
  if (skewPts <= -2) {
    return { put25Iv: bestPutIv, call25Iv: bestCallIv, skewPts, label: 'Call 溢价倒挂 · 追涨/逼空特征', tone: 'greed' };
  }
  return { put25Iv: bestPutIv, call25Iv: bestCallIv, skewPts, label: '多空波动率偏度均衡', tone: 'neutral' };
}

export interface SigmaRangeResult {
  oneSigmaLow: number;
  oneSigmaHigh: number;
  twoSigmaLow: number;
  twoSigmaHigh: number;
}

/**
 * 计算 1σ (68.3%) 与 2σ (95.4%) 到期隐含概率区间
 */
export function calcSigmaRanges(
  spot: number | null,
  atmIv: number | null,
  dteDays: number,
  expectedMoveOverride?: number | null
): SigmaRangeResult | null {
  if (spot == null || spot <= 0) return null;
  let move1: number | null = null;
  if (expectedMoveOverride != null && Number.isFinite(expectedMoveOverride) && expectedMoveOverride > 0) {
    move1 = expectedMoveOverride;
  } else if (atmIv != null && atmIv > 0) {
    const T = Math.max(dteDays, 0.5) / 365;
    move1 = spot * atmIv * Math.sqrt(T);
  }
  if (move1 == null) return null;
  return {
    oneSigmaLow: Math.max(0, spot - move1),
    oneSigmaHigh: spot + move1,
    twoSigmaLow: Math.max(0, spot - 2 * move1),
    twoSigmaHigh: spot + 2 * move1
  };
}

export interface StrategyLegInput {
  id: string;
  contract: OptionContractItem;
  isLong: boolean;
  qty: number;
  customPremium?: number | null; // 可选自定义限价成交权利金
}

export interface MultiLegPayoffResult {
  prices: number[];
  expiryPnl: number[];
  t0Pnl: number[];
  netDebit: number; // >0 为净支出 (Debit), <0 为净收入 (Credit), 按 100 股计
  breakevens: number[];
  maxProfit: number | null; // null 表示理论上无限
  maxLoss: number | null;   // null 表示理论上无限
  popPct: number | null;
  netDelta: number;
  netGamma: number;
  netTheta: number;
  netVega: number;
}

/**
 * 按目标 |Delta| 从期权列表中选出最匹配且流动性有效的合约
 */
export function findContractByDelta(
  list: OptionContractItem[],
  spot: number,
  dteDays: number,
  targetAbsDelta: number,
  opts?: {
    minStrike?: number | null;
    maxStrike?: number | null;
    excludeStrikes?: number[];
  }
): OptionContractItem | null {
  if (list.length === 0 || spot <= 0) return null;
  const excluded = new Set(opts?.excludeStrikes || []);

  let best: OptionContractItem | null = null;
  let bestDiff = Infinity;

  for (const c of list) {
    if (excluded.has(c.strike)) continue;
    if (opts?.minStrike != null && c.strike < opts.minStrike) continue;
    if (opts?.maxStrike != null && c.strike > opts.maxStrike) continue;
    const prem = getContractMidOrLast(c);
    if (prem == null || prem <= 0.01) continue;

    const delta = calcBlackScholesDelta({
      spot,
      strike: c.strike,
      dteDays,
      iv: c.impliedVolatility,
      side: c.side
    });
    if (delta == null) continue;
    const diff = Math.abs(Math.abs(delta) - targetAbsDelta);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = c;
    }
  }

  // 若因 IV 缺失未命中，退回到按行权价粗略匹配
  if (!best) {
    const fallback = list.filter(
      (c) =>
        !excluded.has(c.strike) &&
        (opts?.minStrike == null || c.strike >= opts.minStrike) &&
        (opts?.maxStrike == null || c.strike <= opts.maxStrike)
    );
    if (fallback.length === 0) return null;
    const isCall = String(fallback[0].side).toUpperCase() === 'CALL';
    const estStrike = isCall
      ? spot * (1 + (0.5 - targetAbsDelta) * 0.25)
      : spot * (1 - (0.5 - targetAbsDelta) * 0.25);
    return fallback.reduce((prev, cur) =>
      Math.abs(cur.strike - estStrike) < Math.abs(prev.strike - estStrike) ? cur : prev
    );
  }

  return best;
}

/**
 * 多腿期权组合（1~4 腿，支持附带正股头寸如备兑 Call / 领口）盈亏曲线、净 Greeks、盈亏平衡点与盈利概率 (PoP) 计算
 */
export function calcMultiLegPayoff(
  legs: StrategyLegInput[],
  spot: number | null,
  dteDays: number,
  atmIv: number | null,
  riskFreeRate = 0.043,
  stockLeg?: { shares: number; entryPrice: number } | null,
  scenario?: { ivShiftPct?: number; daysElapsed?: number }
): MultiLegPayoffResult | null {
  if (legs.length === 0 || spot == null || spot <= 0) return null;

  const daysElapsed = Math.max(0, Math.min(dteDays, scenario?.daysElapsed ?? 0));
  const simDteDays = Math.max(dteDays - daysElapsed, 0.25);
  const T = simDteDays / 365;
  const TSim = T;
  const ivShift = (scenario?.ivShiftPct ?? 0) / 100;
  const stockShares = stockLeg?.shares ?? 0;
  const stockEntry = stockLeg?.entryPrice ?? spot;
  let netDebit = 0;
  let netDelta = stockShares / 100;
  let netGamma = 0;
  let netTheta = 0;
  let netVega = 0;
  let minStrike = spot;
  let maxStrike = spot;

  const legInfos = legs.map((leg) => {
    const prem =
      leg.customPremium != null && Number.isFinite(leg.customPremium) && leg.customPremium >= 0
        ? leg.customPremium
        : (getContractMidOrLast(leg.contract) ?? 0);
    const dir = leg.isLong ? 1 : -1;
    const qty = Math.max(1, Math.round(leg.qty));
    const isCall = String(leg.contract.side).toUpperCase() === 'CALL';
    const iv =
      leg.contract.impliedVolatility != null &&
      leg.contract.impliedVolatility > 0.01 &&
      leg.contract.impliedVolatility < 10
        ? leg.contract.impliedVolatility
        : atmIv ?? 0.35;
    const simIv = Math.max(0.03, iv + ivShift);

    netDebit += prem * 100 * dir * qty;
    minStrike = Math.min(minStrike, leg.contract.strike);
    maxStrike = Math.max(maxStrike, leg.contract.strike);

    const g = calcBlackScholesGreeks({
      spot,
      strike: leg.contract.strike,
      dteDays: simDteDays,
      iv: simIv,
      side: leg.contract.side,
      optionPrice: prem,
      riskFreeRate
    });
    if (g.delta != null) netDelta += g.delta * dir * qty;
    if (g.gamma != null) netGamma += g.gamma * dir * qty;
    if (g.theta != null) netTheta += g.theta * dir * qty;
    if (g.vega != null) netVega += g.vega * dir * qty;

    return { strike: leg.contract.strike, prem, dir, qty, isCall, iv, simIv };
  });

  const minP = Math.max(0.5, minStrike * 0.8);
  const maxP = maxStrike * 1.2;
  const steps = 60;
  const stepSize = (maxP - minP) / steps;

  const evalExpiry = (p: number) =>
    (stockShares !== 0 ? (p - stockEntry) * stockShares : 0) +
    legInfos.reduce((sum, l) => {
      const intrinsic = Math.max(0, l.isCall ? p - l.strike : l.strike - p);
      return sum + (intrinsic - l.prem) * 100 * l.dir * l.qty;
    }, 0);

  const sqrtTSim = Math.sqrt(TSim);
  const discTSim = Math.exp(-riskFreeRate * TSim);
  const evalT0 = (p: number) => {
    let total = stockShares !== 0 ? (p - stockEntry) * stockShares : 0;
    if (p <= 0) return total;
    for (let j = 0; j < legInfos.length; j++) {
      const l = legInfos[j];
      if (l.strike <= 0 || l.simIv <= 0 || sqrtTSim <= 0) {
        const intrinsic = Math.max(0, l.isCall ? p - l.strike : l.strike - p);
        total += (intrinsic - l.prem) * 100 * l.dir * l.qty;
        continue;
      }
      const sigmaSqrtT = l.simIv * sqrtTSim;
      const d1 = (Math.log(p / l.strike) + (riskFreeRate + 0.5 * l.simIv * l.simIv) * TSim) / sigmaSqrtT;
      const d2 = d1 - sigmaSqrtT;
      const theo = l.isCall
        ? p * normCdf(d1) - l.strike * discTSim * normCdf(d2)
        : l.strike * discTSim * normCdf(-d2) - p * normCdf(-d1);
      total += (theo - l.prem) * 100 * l.dir * l.qty;
    }
    return total;
  };

  const prices: number[] = [];
  const expiryPnl: number[] = [];
  const t0Pnl: number[] = [];
  const breakevens: number[] = [];

  for (let i = 0; i <= steps; i++) {
    const p = Number((minP + stepSize * i).toFixed(2));
    const expVal = evalExpiry(p);
    const t0Val = evalT0(p);
    prices.push(p);
    expiryPnl.push(Number(expVal.toFixed(2)));
    t0Pnl.push(Number(t0Val.toFixed(2)));
  }

  // 分段线性精确求解全区间盈亏平衡点（按行权价节点切分，避免采样步长漏算或四舍五入误判）
  const uniqueStrikes = Array.from(new Set(legInfos.map((l) => l.strike))).sort((a, b) => a - b);
  const farRight = Math.max(maxStrike * 3, spot * 3, 1000);
  const knots = [0.001, ...uniqueStrikes.filter((k) => k > 0.001 && k < farRight), farRight];
  for (let i = 1; i < knots.length; i++) {
    const a = knots[i - 1];
    const b = knots[i];
    const fa = evalExpiry(a);
    const fb = evalExpiry(b);
    if ((fa < -1e-6 && fb > 1e-6) || (fa > 1e-6 && fb < -1e-6)) {
      const root = a + (-fa / (fb - fa)) * (b - a);
      const rounded = Number(root.toFixed(2));
      if (breakevens.length === 0 || Math.abs(breakevens[breakevens.length - 1] - rounded) > 0.01) {
        breakevens.push(rounded);
      }
    } else if (i > 1 && Math.abs(fa) <= 1e-6) {
      const prevFa = evalExpiry(knots[i - 2]);
      if ((prevFa < -1e-6 && fb > 1e-6) || (prevFa > 1e-6 && fb < -1e-6)) {
        const rounded = Number(a.toFixed(2));
        if (breakevens.length === 0 || Math.abs(breakevens[breakevens.length - 1] - rounded) > 0.01) {
          breakevens.push(rounded);
        }
      }
    }
  }

  // 右尾斜率（正股 + Call 净头寸）决定上限是否无限
  const netCallSlope =
    stockShares / 100 + legInfos.reduce((s, l) => s + (l.isCall ? l.dir * l.qty : 0), 0);
  const samplePoints = [0, ...legInfos.map((l) => l.strike), ...prices];
  const sampleVals = samplePoints.map(evalExpiry);
  const finiteMax = Math.max(...sampleVals);
  const finiteMin = Math.min(...sampleVals);

  const maxProfit = netCallSlope > 0.0001 ? null : finiteMax;
  const maxLoss = netCallSlope < -0.0001 ? null : finiteMin;

  // 数值积分估算对数正态分布下的到期盈利概率 (PoP)
  const baseSigma = atmIv != null && atmIv > 0.01 && atmIv < 10 ? atmIv : legInfos[0].iv;
  const sigma = Math.max(0.03, baseSigma + ivShift);
  let popPct: number | null = null;
  if (sigma > 0) {
    const sqrtT = Math.sqrt(T);
    const mu = Math.log(spot) + (riskFreeRate - 0.5 * sigma * sigma) * T;
    const zMin = -4;
    const zMax = 4;
    const zSteps = 160;
    const dz = (zMax - zMin) / zSteps;
    let winProb = 0;
    for (let i = 0; i < zSteps; i++) {
      const zMid = zMin + (i + 0.5) * dz;
      const pMid = Math.exp(mu + sigma * sqrtT * zMid);
      if (evalExpiry(pMid) > 0) {
        winProb += normPdf(zMid) * dz;
      }
    }
    popPct = Math.max(0, Math.min(100, winProb * 100));
  }

  return {
    prices,
    expiryPnl,
    t0Pnl,
    netDebit,
    breakevens,
    maxProfit,
    maxLoss,
    popPct,
    netDelta,
    netGamma,
    netTheta,
    netVega
  };
}

export interface StrategySuitabilityResult {
  level: 'high' | 'medium' | 'caution';
  badge: string;
  reasons: string[];
}

const SELLER_PRESETS = new Set([
  'wheel_csp',
  'wheel_cc',
  'jade_lizard',
  'bull_put',
  'bear_call',
  'iron_condor',
  'iron_butterfly',
  'short_straddle',
  'short_strangle',
  'collar'
]);

const RANGE_PRESETS = new Set([
  'iron_condor',
  'iron_butterfly',
  'call_butterfly',
  'short_straddle',
  'short_strangle'
]);

const VOL_BUYER_PRESETS = new Set([
  'long_straddle',
  'long_strangle',
  'call_backspread',
  'put_backspread'
]);

/**
 * 结合当前实时报价环境 (IV/HV、DTE、25Δ 偏度、Net GEX) 评估当前策略适配度
 */
export function evaluateStrategySuitability(params: {
  presetId: string;
  dteDays: number;
  atmIv: number | null;
  hv20: number | null;
  skewPts: number | null;
  totalNetGex: number;
}): StrategySuitabilityResult {
  const { presetId, dteDays, atmIv, hv20, skewPts, totalNetGex } = params;
  const isSeller = SELLER_PRESETS.has(presetId);
  const isRange = RANGE_PRESETS.has(presetId);
  const isVolBuyer = VOL_BUYER_PRESETS.has(presetId);

  let points = 0;
  const reasons: string[] = [];

  // 1. IV vs HV 估值环境
  if (atmIv != null && hv20 != null && hv20 > 0) {
    const ratio = atmIv / hv20;
    if (ratio >= 1.15) {
      if (isSeller) {
        points += 2;
        reasons.push(`当前 IV/HV=${ratio.toFixed(2)}x 期权偏贵，卖方收租优势明显`);
      } else {
        points -= 2;
        reasons.push(`当前 IV/HV=${ratio.toFixed(2)}x 期权溢价偏高，买方成本偏贵`);
      }
    } else if (ratio <= 0.85) {
      if (isSeller) {
        points -= 1;
        reasons.push(`当前 IV/HV=${ratio.toFixed(2)}x 波动率偏低，卖方权利金较薄`);
      } else {
        points += 2;
        reasons.push(`当前 IV/HV=${ratio.toFixed(2)}x 期权偏便宜，利于买方建仓`);
      }
    } else {
      reasons.push(`IV/HV=${ratio.toFixed(2)}x 波动率估值中性`);
    }
  }

  // 2. DTE 时间衰减窗口
  if (isSeller) {
    if (dteDays >= 21 && dteDays <= 45) {
      points += 1;
      reasons.push(`${dteDays}天处于卖方 Theta 衰减黄金窗口 (21~45天)`);
    } else if (dteDays <= 7) {
      points -= 1;
      reasons.push(`仅剩 ${dteDays} 天，临近到期 Gamma 波动风险偏高`);
    }
  } else {
    if (dteDays >= 30) {
      points += 1;
      reasons.push(`${dteDays}天时间价值充裕，日均 Theta 损耗较温和`);
    } else if (dteDays <= 10) {
      points -= 1;
      reasons.push(`仅剩 ${dteDays} 天，买方时间价值衰减极快`);
    }
  }

  // 3. 25Δ 偏度环境
  if (skewPts != null) {
    if (skewPts >= 3 && (presetId === 'wheel_csp' || presetId === 'bull_put' || presetId === 'jade_lizard')) {
      points += 1;
      reasons.push(`25Δ Put 偏度 +${skewPts.toFixed(1)}%，卖 Put 权利金溢价丰厚`);
    } else if (skewPts >= 3 && presetId === 'protective_put') {
      points -= 1;
      reasons.push(`25Δ Put 偏度偏高 (+${skewPts.toFixed(1)}%)，单买 Put 保险成本偏贵，可考虑领口(Collar)`);
    }
  }

  // 4. Net GEX 市场结构
  if (isRange) {
    if (totalNetGex > 0) {
      points += 1;
      reasons.push('正 Gamma 市场环境，标的易区间震荡，契合中性策略');
    } else if (totalNetGex < 0) {
      points -= 1;
      reasons.push('负 Gamma 环境易出单边放大波动，中性策略需收紧风控');
    }
  } else if (isVolBuyer) {
    if (totalNetGex < 0) {
      points += 1;
      reasons.push('负 Gamma 环境易触发趋势加速，利于波动率买方');
    }
  }

  if (points >= 2) {
    return { level: 'high', badge: '高度契合当前行情', reasons };
  }
  if (points <= -1) {
    return { level: 'caution', badge: '当前环境需谨慎', reasons };
  }
  return { level: 'medium', badge: '中性适配', reasons };
}

export interface LiveStrategyPlan {
  id: string;
  tier: 'conservative' | 'neutral' | 'aggressive';
  title: string;
  subtitle: string;
  isRecommended: boolean;
  strikesSummary: string;
  netDebit: number;
  maxProfit: number | null;
  maxLoss: number | null;
  popPct: number | null;
  avgSpreadPct: number | null;
  riskReward: number | null; // 最大盈利 / 最大亏损
  legs: StrategyLegInput[];
  stockLeg: { shares: number; entryPrice: number } | null;
}

/**
 * 评估多套基于实时报价的候选方案，自动计算流动性、胜率、盈亏比并标出综合最优方案
 */
export function rankLiveStrategyPlans(
  candidates: {
    tier: 'conservative' | 'neutral' | 'aggressive';
    title: string;
    subtitle: string;
    legs: StrategyLegInput[];
    stockLeg: { shares: number; entryPrice: number } | null;
  }[],
  spot: number | null,
  dteDays: number,
  atmIv: number | null
): LiveStrategyPlan[] {
  if (spot == null || spot <= 0) return [];

  const seenKeys = new Set<string>();
  const plans: (LiveStrategyPlan & { score: number })[] = [];

  for (const cand of candidates) {
    if (cand.legs.length === 0) continue;
    const sig = cand.legs
      .map((l) => `${l.isLong ? 'L' : 'S'}${l.qty}${l.contract.side[0]}${l.contract.strike}`)
      .join('|');
    if (seenKeys.has(sig)) continue;
    seenKeys.add(sig);

    const payoff = calcMultiLegPayoff(cand.legs, spot, dteDays, atmIv, 0.043, cand.stockLeg);
    if (!payoff) continue;

    // 计算各腿平均买卖价差率（衡量实时流动性）
    const spreads: number[] = [];
    for (const leg of cand.legs) {
      const b = leg.contract.bid;
      const a = leg.contract.ask;
      if (b != null && a != null && b > 0 && a >= b) {
        spreads.push(((a - b) / ((a + b) / 2)) * 100);
      }
    }
    const avgSpreadPct =
      spreads.length > 0 ? spreads.reduce((s, v) => s + v, 0) / spreads.length : null;

    const riskReward =
      payoff.maxProfit != null && payoff.maxLoss != null && payoff.maxLoss < -1
        ? payoff.maxProfit / Math.abs(payoff.maxLoss)
        : null;

    const strikesSummary = cand.legs
      .map(
        (l) =>
          `${l.isLong ? '买' : '卖'}${l.qty > 1 ? l.qty : ''} $${Number.isInteger(l.contract.strike) ? l.contract.strike : l.contract.strike.toFixed(1)}${l.contract.side === 'CALL' ? 'C' : 'P'}`
      )
      .join(' / ');

    // 综合评分：胜率 + 盈亏比均衡度 + 流动性（扣减高价差惩罚）+ 中性档轻微加分
    const popScore = (payoff.popPct ?? 50) * 0.6;
    const rrScore = riskReward != null ? Math.min(3, riskReward) * 14 : 16;
    const spreadPenalty = avgSpreadPct != null ? Math.min(30, avgSpreadPct * 1.1) : 0;
    const tierBonus = cand.tier === 'neutral' ? 6 : 0;
    const score = popScore + rrScore - spreadPenalty + tierBonus;

    plans.push({
      id: `${cand.tier}-${sig}`,
      tier: cand.tier,
      title: cand.title,
      subtitle: cand.subtitle,
      isRecommended: false,
      strikesSummary,
      netDebit: payoff.netDebit,
      maxProfit: payoff.maxProfit,
      maxLoss: payoff.maxLoss,
      popPct: payoff.popPct,
      avgSpreadPct,
      riskReward,
      legs: cand.legs,
      stockLeg: cand.stockLeg,
      score
    });
  }

  if (plans.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < plans.length; i++) {
      if (plans[i].score > plans[bestIdx].score) bestIdx = i;
    }
    plans[bestIdx].isRecommended = true;
  }

  return plans.map(({ score: _s, ...rest }) => rest);
}
