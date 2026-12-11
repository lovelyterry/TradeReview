import type { Trade, OpenPosition, ClosedPosition, SummaryStats } from '../types/ledger';
import { getUnderlyingSymbol, parseOptionStrike, parseOptionExpiryDate, isOptionSymbol, isNonSecuritiesItem, isCashEquivalentSymbol, TRADE_TYPES } from './parser';

export function calcCostBasis(trades: Trade[], mutateTrades = true): { openRows: OpenPosition[]; closedRows: ClosedPosition[] } {
  const markTrade = (t: Trade, pnl: number, date?: string | null) => {
    if (!mutateTrades) return;
    (t as any)._realizedPnl = pnl;
    if (date !== undefined) (t as any)._realizedDate = date;
  };
  // 0. 获取当前所有交易记录中的最大交易日期 (全局账单最新截至日期)
  let maxAccountDate = '';
  trades.forEach(t => {
    const d = t['日期'] ? String(t['日期']) : '';
    if (d && (!maxAccountDate || d > maxAccountDate)) {
      maxAccountDate = d;
    }
  });

  // 1. 按底层标的代码分组 (严格过滤利息/出入金/管理费等非证券项)
  const symGroup: Record<string, Trade[]> = {};
  trades.forEach(t => {
    const symStr = String(t['代码'] || '');
    if (!symStr || symStr === '-' || symStr === 'nan') return;
    if (isNonSecuritiesItem(symStr)) return;
    const under = getUnderlyingSymbol(symStr);
    if (isNonSecuritiesItem(under)) return;
    if (!symGroup[under]) symGroup[under] = [];
    symGroup[under].push(t);
  });

  const openRows: OpenPosition[] = [];
  const closedRows: ClosedPosition[] = [];

  // 2. 对每个标的代码独立计算股票持仓与做 T 盈亏
  Object.keys(symGroup).forEach(sym => {
    if (isNonSecuritiesItem(sym)) return;
    const symTrades = symGroup[sym];
    // 过滤纯利息/转账等非交易项 (必须包含至少一笔真实证券买卖/行权交易)
    const hasRealTrade = symTrades.some(t => TRADE_TYPES.has(String(t['交易类型'] || '')) || t['数量']);
    if (!hasRealTrade) return;

    // 按时间正序排列该标的的所有交易 (保持同日期在 CSV 中的原始稳定顺序)
    const sortedTrades = symTrades.slice().sort((a, b) => {
      const da = a['日期'] ? String(a['日期']) : '';
      const db = b['日期'] ? String(b['日期']) : '';
      if (da !== db) return da.localeCompare(db);
      return 0; // 保持原有稳定顺序
    });

    // 统计持有到期归零且未发生买回平仓的期权合约
    const pureExpiredContractSet = new Set<string>();
    const contractTradesMap: Record<string, Trade[]> = {};
    symTrades.forEach(t => {
      const s = String(t['代码'] || '');
      if (isOptionSymbol(s)) {
        if (!contractTradesMap[s]) contractTradesMap[s] = [];
        contractTradesMap[s].push(t);
      }
    });

    Object.entries(contractTradesMap).forEach(([s, cTrades]) => {
      const expiryDate = parseOptionExpiryDate(s);
      if (expiryDate && expiryDate <= maxAccountDate) {
        const hasBuy = cTrades.some(x => (Number(x['数量']) || 0) > 0);
        const hasSell = cTrades.some(x => (Number(x['数量']) || 0) < 0);
        const netQty = cTrades.reduce((sum, x) => sum + (Number(x['数量']) || 0), 0);
        // 1) 纯卖出且持有到期作废（权利金全收落袋）
        // 2) 纯买入且持有到期作废（权利金全部损失归零）
        if ((!hasBuy && netQty < -1e-5) || (!hasSell && netQty > 1e-5)) {
          pureExpiredContractSet.add(s);
        }
      }
    });

    let runningQty = 0;
    let runningCost = 0;
    const optRunningQtyMap: Record<string, number> = {}; // 按具体期权代码精准追踪当前持仓张数
    const optRunningCostMap: Record<string, number> = {}; // 按具体期权代码精准追踪当前持仓权利金成本
    const optionOpenQtyMap: Record<string, number> = {}; // 按具体期权代码精准追踪未平仓张数
    const optionNetPremiumMap: Record<string, number> = {}; // 按具体期权代码追踪其收付的净权利金
    const lastOptOpenTradeMap: Record<string, Trade> = {}; // 记录每个期权合约最近一笔开仓/加仓交易，用于结算混合买卖后到期归零的剩余权利金
    let realizedPnl = 0;
    let optPremium = 0;
    let divSum = 0;
    let taxSum = 0;
    let txCount = 0;
    let netSum = 0;
    let grossCashFlow = 0;
    let peakCapital = 0;
    let totalOptAbsCap = 0;
    let commSum = 0;
    let firstBuyDate = '';
    let lastCloseDate = '';

    sortedTrades.forEach(t => {
      txCount++;
      if (mutateTrades) (t as any)._realizedPnl = 0;
      netSum += (t['净额'] || 0);
      commSum += (t['佣金'] || 0);

      const tDate = t['日期'] ? String(t['日期']) : '';
      if (tDate) {
        if (!firstBuyDate || tDate < firstBuyDate) firstBuyDate = tDate;
        if (!lastCloseDate || tDate > lastCloseDate) lastCloseDate = tDate;
      }

      const symStr = String(t['代码'] || '');
      const type = String(t['交易类型'] || '');

      // 统计该标的产生的预扣税/预扣税费
      if (type === '外国预扣税' || type === 'Withholding Tax') {
        taxSum += (t['净额'] || 0);
        markTrade(t, t['净额'] || 0);
      }
      // 统计该标的产生的股息/替代支付收益
      else if (['股息', '替代支付', 'Dividend', 'Dividends', 'Payment In Lieu', 'Payment in Lieu'].includes(type)) {
        divSum += (t['净额'] || 0);
        markTrade(t, t['净额'] || 0);
      }
      // 如果是期权交易 (代码符合标准 OCC 期权规范，避免误伤 BRK B 等带空格的正股)
      else if (isOptionSymbol(symStr)) {
        const optQty = Number(t['数量']) || 0;
        const netAmt = (t['净额'] || 0);
        grossCashFlow += Math.abs(netAmt);
        optPremium += netAmt;
        optionNetPremiumMap[symStr] = (optionNetPremiumMap[symStr] || 0) + netAmt;

        const curQty = optRunningQtyMap[symStr] || 0;
        const curCost = optRunningCostMap[symStr] || 0;

        // 判断该期权合约是否为平仓/减仓动作 (当前有多头且卖平，或者当前有空头且买入平仓)
        const isOptClosing = (curQty > 1e-5 && optQty < -1e-5) || (curQty < -1e-5 && optQty > 1e-5);

        if (isOptClosing) {
          const closeQty = Math.abs(optQty) <= Math.abs(curQty) ? optQty : -curQty;
          const remQty = optQty - closeQty;

          const closeRatio = Math.abs(closeQty) / Math.abs(optQty);
          const closeNet = netAmt * closeRatio;
          const remNet = netAmt * (1 - closeRatio);

          const avgCost = curCost / curQty;
          const costOfClosed = avgCost * closeQty;

          const pnlDelta = closeNet + costOfClosed;
          markTrade(t, pnlDelta, tDate);

          optRunningQtyMap[symStr] = curQty + closeQty;
          optRunningCostMap[symStr] = curCost + costOfClosed;

          if (Math.abs(optRunningQtyMap[symStr]) < 1e-5) {
            optRunningQtyMap[symStr] = 0;
            optRunningCostMap[symStr] = 0;
          }
          if (Math.abs(remQty) > 1e-5) {
            optRunningQtyMap[symStr] = remQty;
            optRunningCostMap[symStr] = -remNet;
            lastOptOpenTradeMap[symStr] = t;
          }
        } else {
          // 开仓 / 加仓
          optRunningQtyMap[symStr] = curQty + optQty;
          optRunningCostMap[symStr] = curCost - netAmt;
          lastOptOpenTradeMap[symStr] = t;

          if (Math.abs(optRunningQtyMap[symStr]) < 1e-5) {
            optRunningQtyMap[symStr] = 0;
            optRunningCostMap[symStr] = 0;
          }

          const expiryDate = parseOptionExpiryDate(symStr);
          // 纯单边到期期权在到期日结算（卖方盈利 netAmt，买方亏损 netAmt）；已平仓期权仅在平仓日结算
          if (pureExpiredContractSet.has(symStr)) {
            markTrade(t, netAmt, expiryDate);
          } else {
            markTrade(t, 0, tDate);
          }
        }

        // 只有当期权到期日明确晚于全局最新账单日期(即真正尚未到期的期权)，才追踪其买卖对消后的未平仓张数
        const expiryDate = parseOptionExpiryDate(symStr);
        if (!expiryDate || (maxAccountDate && expiryDate > maxAccountDate)) {
          optionOpenQtyMap[symStr] = (optionOpenQtyMap[symStr] || 0) + optQty;
        }
        totalOptAbsCap += Math.abs(optRunningCostMap[symStr] || 0) - Math.abs(curCost);
        peakCapital = Math.max(peakCapital, Math.abs(runningCost) + totalOptAbsCap);
      }
      // 如果是正股交易
      else if (TRADE_TYPES.has(type) && t['数量'] !== null && t['数量'] !== 0) {
        const qty = Number(t['数量']) || 0;
        const net = Number(t['净额']) || 0;
        grossCashFlow += Math.abs(net);

        // 特殊处理拆股 (Split)
        if (type === '拆股' || type === 'Split') {
          runningQty += qty;
          markTrade(t, 0);
          if (Math.abs(runningQty) < 1e-5) {
            runningQty = 0;
            runningCost = 0;
          }
          return;
        }

        // 判断是否为平仓/减仓动作
        const isClosing = (runningQty > 1e-5 && qty < -1e-5) || (runningQty < -1e-5 && qty > 1e-5);
        if (isClosing) {
          const closeQty = Math.abs(qty) <= Math.abs(runningQty) ? qty : -runningQty;
          const remQty = qty - closeQty;

          const closeRatio = Math.abs(closeQty) / Math.abs(qty);
          const closeNet = net * closeRatio;
          const remNet = net * (1 - closeRatio);

          const avgCost = runningCost / runningQty;
          const costOfClosed = avgCost * closeQty;

          const pnlDelta = (closeNet + costOfClosed);
          realizedPnl += pnlDelta;
          markTrade(t, pnlDelta);
          runningQty += closeQty;
          runningCost += costOfClosed;

          if (Math.abs(runningQty) < 1e-5) {
            runningQty = 0;
            runningCost = 0;
          }

          // 处理仓位反转 (多转空 / 空转多)
          if (Math.abs(remQty) > 1e-5) {
            runningQty = remQty;
            runningCost = -remNet;
          }
        } else {
          // 开仓记录持仓成本，不计已实现盈亏
          markTrade(t, 0);
          runningQty += qty;
          runningCost -= net;
          if (Math.abs(runningQty) < 1e-5) {
            runningQty = 0;
            runningCost = 0;
          }
        }
        peakCapital = Math.max(peakCapital, Math.abs(runningCost) + totalOptAbsCap);
      }
    });

    // 结算既有买入又有卖出、但到期时仍有剩余未平仓张数的期权合约（到期作废归零）
    if (mutateTrades) {
      Object.entries(optRunningQtyMap).forEach(([symStr, remQty]) => {
        if (Math.abs(remQty) <= 1e-5 || pureExpiredContractSet.has(symStr)) return;
        const expiryDate = parseOptionExpiryDate(symStr);
        if (expiryDate && maxAccountDate && expiryDate <= maxAccountDate) {
          const remCost = optRunningCostMap[symStr] || 0;
          const targetTrade = lastOptOpenTradeMap[symStr];
          if (targetTrade && Math.abs(remCost) > 1e-6) {
            if (!(targetTrade as any)._realizedPnl) {
              (targetTrade as any)._realizedPnl = -remCost;
              (targetTrade as any)._realizedDate = expiryDate;
            } else {
              (targetTrade as any)._realizedPnl += -remCost;
              (targetTrade as any)._realizedDate = expiryDate;
            }
          }
        }
      });
    }

    // 精准汇总当前尚未到期/未平仓的期权张数与明细，并计算未平仓期权的权利金
    let openOptPremium = 0;
    const runningOptionQty = Object.values(optionOpenQtyMap).reduce((sum, q) => sum + q, 0);
    const openOptions = Object.entries(optionOpenQtyMap)
      .filter(([_, qty]) => Math.abs(qty) > 1e-5)
      .map(([optionSym, qty]) => {
        const strike = parseOptionStrike(optionSym);
        const expiryDate = parseOptionExpiryDate(optionSym);
        let type: 'CALL' | 'PUT' | 'UNKNOWN' = 'UNKNOWN';
        if (/[C]\d{8}$/.test(optionSym.trim())) {
          type = 'CALL';
        } else if (/[P]\d{8}$/.test(optionSym.trim())) {
          type = 'PUT';
        }
        const netPrem = -(optRunningCostMap[optionSym] ?? -(optionNetPremiumMap[optionSym] || 0));
        openOptPremium += netPrem;
        return {
          symbol: optionSym,
          qty,
          expiryDate,
          strike,
          type,
          netPremium: netPrem
        };
      });

    // 已到期/已平仓的期权收益 (未平仓/未到期的期权权利金不计入摊薄成本)
    const closedOptPremium = optPremium - openOptPremium;
    const netDivAndTax = divSum + taxSum;
    const combinedPnl = realizedPnl + closedOptPremium + netDivAndTax;

    // 如果当前仍有正股持仓 或 仍有尚未平仓的期权（兼容净合约数为 0 的多腿价差组合），计入当前持仓列表 (Open Position)
    if (Math.abs(runningQty) > 1e-5 || openOptions.length > 0) {
      const hasStock = Math.abs(runningQty) > 1e-5;
      const absCost = Math.abs(runningCost);
      const absQty = hasStock ? Math.abs(runningQty) : 0;

      // 仅在持有正股时计算均价与摊薄成本，纯期权持仓(无正股)设为 null
      // 多头时历史盈利降低保本价；空头时历史盈利提高保本价（缓冲垫变厚）
      const avg = hasStock ? absCost / absQty : null;
      const dirSign = runningQty >= 0 ? 1 : -1;
      const allinCost = absCost - dirSign * (realizedPnl + closedOptPremium);
      const allinAvg = hasStock ? allinCost / absQty : null;

      const ultimateCost = allinCost - dirSign * netDivAndTax;
      const ultimateAvg = hasStock ? ultimateCost / absQty : null;

      // 计算持仓天数 (建仓至最近交易日)
      let holdingDays = 0;
      if (firstBuyDate && lastCloseDate) {
        const d1 = new Date(firstBuyDate).getTime();
        const d2 = new Date(lastCloseDate).getTime();
        if (!isNaN(d1) && !isNaN(d2)) {
          holdingDays = Math.max(0, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)));
        }
      }

      // 计算当前持仓在历史已平仓段的累计资本-时间占用 (Total Capital-Days)
      let openCapitalDays = 0;
      const stockLots: { qty: number; cost: number; dateMs: number }[] = [];
      let stockHead = 0;
      let currentStockQty = 0;
      const optionLots: Record<string, { strike: number | null; isSell: boolean; isCall: boolean; qty: number; netCost: number; dateMs: number }[]> = {};
      const optHeads: Record<string, number> = {};
      let openSellCallsQty = 0;

      // 基准日期：若账单内有最新交易日期，优先使用账单截至日期，避免历史旧账单虚增天数
      const benchmarkDateMs = maxAccountDate ? Date.parse(maxAccountDate) : Date.now();
      const nowMs = isNaN(benchmarkDateMs) ? Date.now() : benchmarkDateMs;

      sortedTrades.forEach(t => {
        const tDateStr = t['日期'] ? String(t['日期']) : '';
        if (!tDateStr) return;
        const tDateMs = Date.parse(tDateStr);
        if (isNaN(tDateMs)) return;

        const symStr = String(t['代码'] || '');
        const type = String(t['交易类型'] || '');

        if (isOptionSymbol(symStr)) {
          const qty = Number(t['数量']) || 0;
          if (Math.abs(qty) < 1e-9) return;
          const net = Number(t['净额']) || 0;
          const strike = parseOptionStrike(symStr);
          const isCall = /[C]\d{8}$/.test(symStr.trim());

          if (!optionLots[symStr]) {
            optionLots[symStr] = [];
            optHeads[symStr] = 0;
          }
          const lots = optionLots[symStr];
          let optHead = optHeads[symStr];

          if (optHead >= lots.length || (lots[optHead].isSell && qty < 0) || (!lots[optHead].isSell && qty > 0)) {
            const isSell = qty < 0;
            let perUnitCapital = 0;
            if (isSell) {
              const isCovered = isCall && (currentStockQty >= (openSellCallsQty + Math.abs(qty)) * 100);
              if (isCovered) {
                perUnitCapital = 0;
              } else {
                perUnitCapital = strike ? strike * 100 : Math.abs(net / qty);
              }
            } else {
              perUnitCapital = Math.abs(net / Math.abs(qty));
            }
            const absQ = Math.abs(qty);
            lots.push({ strike, isSell, isCall, qty: absQ, netCost: perUnitCapital, dateMs: tDateMs });
            if (isSell && isCall) openSellCallsQty += absQ;
          } else {
            let matchQty = Math.abs(qty);
            while (matchQty > 1e-5 && optHead < lots.length) {
              const head = lots[optHead];
              const takeQty = Math.min(matchQty, head.qty);
              const days = Math.max(1, Math.round((tDateMs - head.dateMs) / 86400000));
              openCapitalDays += head.netCost * takeQty * days;
              head.qty -= takeQty;
              if (head.isSell && head.isCall) openSellCallsQty = Math.max(0, openSellCallsQty - takeQty);
              matchQty -= takeQty;
              if (head.qty < 1e-5) optHead++;
            }
            optHeads[symStr] = optHead;
            // 处理期权仓位反手（平仓数量大于原有持仓）
            if (matchQty > 1e-5) {
              const isSell = qty < 0;
              const perUnitCapital = isSell
                ? (strike ? strike * 100 : Math.abs(net / Math.abs(qty)))
                : Math.abs(net / Math.abs(qty));
              lots.push({ strike, isSell, isCall, qty: matchQty, netCost: perUnitCapital, dateMs: tDateMs });
              if (isSell && isCall) openSellCallsQty += matchQty;
            }
          }
        } else if (TRADE_TYPES.has(type) && t['数量'] !== null && t['数量'] !== 0) {
          const qty = Number(t['数量']) || 0;
          const price = Math.abs(Number(t['价格']) || 0);
          if (type === '拆股' || type === 'Split') {
            if (Math.abs(currentStockQty) > 1e-5 && Math.sign(currentStockQty + qty) === Math.sign(currentStockQty)) {
              const ratio = (currentStockQty + qty) / currentStockQty;
              for (let i = stockHead; i < stockLots.length; i++) {
                stockLots[i].qty *= ratio;
              }
              currentStockQty += qty;
            }
            return;
          }

          if (qty > 0) {
            if (currentStockQty < -1e-5) {
              // 回补空头
              let coverQty = qty;
              while (coverQty > 1e-5 && stockHead < stockLots.length) {
                const head = stockLots[stockHead];
                const takeQty = Math.min(coverQty, head.qty);
                const takeCost = (head.cost / head.qty) * takeQty;
                const days = Math.max(1, Math.round((tDateMs - head.dateMs) / 86400000));
                openCapitalDays += takeCost * days;
                head.qty -= takeQty;
                head.cost -= takeCost;
                currentStockQty = Math.min(0, currentStockQty + takeQty);
                coverQty -= takeQty;
                if (head.qty < 1e-5) stockHead++;
              }
              if (coverQty > 1e-5) {
                stockLots.push({ qty: coverQty, cost: price * coverQty, dateMs: tDateMs });
                currentStockQty += coverQty;
              }
            } else {
              stockLots.push({ qty, cost: price * qty, dateMs: tDateMs });
              currentStockQty += qty;
            }
          } else if (qty < 0) {
            if (currentStockQty > 1e-5) {
              let matchQty = Math.abs(qty);
              while (matchQty > 1e-5 && stockHead < stockLots.length) {
                const head = stockLots[stockHead];
                const takeQty = Math.min(matchQty, head.qty);
                const takeCost = (head.cost / head.qty) * takeQty;
                const days = Math.max(1, Math.round((tDateMs - head.dateMs) / 86400000));
                openCapitalDays += takeCost * days;
                head.qty -= takeQty;
                head.cost -= takeCost;
                currentStockQty = Math.max(0, currentStockQty - takeQty);
                matchQty -= takeQty;
                if (head.qty < 1e-5) stockHead++;
              }
              if (matchQty > 1e-5) {
                stockLots.push({ qty: matchQty, cost: price * matchQty, dateMs: tDateMs });
                currentStockQty -= matchQty;
              }
            } else {
              const shortQty = Math.abs(qty);
              stockLots.push({ qty: shortQty, cost: price * shortQty, dateMs: tDateMs });
              currentStockQty -= shortQty;
            }
          }
        }
      });

      // 加上目前尚未平仓的正股段从买入日计算截至今天的 Capital-Days
      for (let i = stockHead; i < stockLots.length; i++) {
        const head = stockLots[i];
        if (head.qty > 1e-5) {
          const days = Math.max(1, Math.round((nowMs - head.dateMs) / 86400000));
          openCapitalDays += head.cost * days;
        }
      }

      // 加上目前尚未平仓的期权段截至到期日或今天的 Capital-Days
      for (const [symStr, lots] of Object.entries(optionLots)) {
        const h = optHeads[symStr] || 0;
        const expiryStr = parseOptionExpiryDate(symStr);
        const expiryMs = expiryStr ? Date.parse(expiryStr) : NaN;
        const endMs = !isNaN(expiryMs) ? Math.min(nowMs, expiryMs) : nowMs;
        for (let i = h; i < lots.length; i++) {
          const head = lots[i];
          if (head.qty > 1e-5 && head.netCost > 0) {
            const days = Math.max(1, Math.round((endMs - head.dateMs) / 86400000));
            openCapitalDays += head.netCost * head.qty * days;
          }
        }
      }

      openRows.push({
        sym,
        qty: runningQty,
        cost: absCost,
        avg: avg,
        allinAvg: allinAvg,
        realized: realizedPnl,
        optPremium: closedOptPremium,
        divSum: divSum,
        taxSum: taxSum,
        commSum: commSum,
        ultimateAvg: ultimateAvg,
        combinedPnl: combinedPnl,
        firstBuyDate: firstBuyDate || '-',
        weight: 0,
        holdingDays,
        openOptionQty: runningOptionQty,
        openOptions,
        totalCapitalDays: openCapitalDays
      });
    } else {
      // 计入已平仓列表 (Closed Position)
      let holdingDays = 0;
      if (firstBuyDate && lastCloseDate) {
        const d1 = new Date(firstBuyDate).getTime();
        const d2 = new Date(lastCloseDate).getTime();
        if (!isNaN(d1) && !isNaN(d2)) {
          holdingDays = Math.max(1, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)));
        }
      }
      // 计算平仓交易年化收益率（优先使用持仓期间峰值占用本金，兜底使用双向成交额的一半）
      const costEstimate = peakCapital > 1 ? peakCapital : Math.max(grossCashFlow / 2, 1);
      const annualizedRoi = holdingDays > 0 ? (combinedPnl / costEstimate) * (365 / holdingDays) * 100 : 0;

      closedRows.push({
        sym,
        realized: realizedPnl,
        optPremium: closedOptPremium,
        divSum: divSum,
        taxSum: taxSum,
        combinedPnl: combinedPnl,
        txCount,
        netSum,
        commSum,
        firstBuyDate: firstBuyDate || '-',
        lastCloseDate: lastCloseDate || '-',
        annualizedRoi: Number(annualizedRoi.toFixed(2))
      });
    }
  });

  // 统一计算持仓占用资金百分比 (Weight %)，现金等价物 (SGOV/BOXX 等) 不计入仓位占比
  const totalCostAllOpen = openRows
    .filter(r => !isCashEquivalentSymbol(r.sym))
    .reduce((sum, r) => sum + r.cost, 0);
  openRows.forEach(r => {
    r.weight = (!isCashEquivalentSymbol(r.sym) && totalCostAllOpen > 0)
      ? (r.cost / totalCostAllOpen) * 100
      : 0;
  });

  return { openRows, closedRows };
}

const DIV_OR_INTEREST_TYPES = new Set([
  '股息',
  '外国预扣税',
  '替代支付',
  '贷方利息',
  '借方利息',
  'Dividend',
  'Dividends',
  'Withholding Tax',
  'Payment in Lieu',
  'Credit Interest',
  'Debit Interest'
]);
const TRANSFER_TYPES = new Set(['存款', 'Deposit', '取款', 'Withdrawal']);

export function computeSummaryStats(
  filteredTrades: Trade[],
  filterInternalTransfers = true,
  isDateFiltered = false
): SummaryStats {
  let totalRealized = 0;
  let totalDivs = 0;
  let totalOtherFees = 0;
  let totalComm = 0;
  let totalDeposits = 0;
  let totalWithdrawals = 0;

  filteredTrades.forEach(t => {
    const type = String(t['交易类型'] || '');
    const net = Number(t['净额']) || 0;
    const comm = Number(t['佣金']) || 0;
    const symStr = String(t['代码'] || '');
    const desc = String(t['说明'] || '');

    totalComm += comm;

    const isInternal = filterInternalTransfers && (desc.includes('现金转账') || desc.includes('Internal') || desc.includes('划转'));
    if (type === '存款' || type === 'Deposit') {
      if (!isInternal) totalDeposits += net;
    } else if (type === '取款' || type === 'Withdrawal') {
      if (!isInternal) totalWithdrawals += net;
    }

    // 过滤掉期权代码，保留正股（含带空格的 BRK B 等）及中英文各类利息/股息
    const isDivOrInterest = !isOptionSymbol(symStr) && DIV_OR_INTEREST_TYPES.has(type);
    if (isDivOrInterest) {
      totalDivs += net;
    }

    // 计入其它费用、外汇交易损益、汇兑调整等非证券买卖/出入金/股息类的账户净额变动
    const isTransfer = TRANSFER_TYPES.has(type);
    const isTrade = TRADE_TYPES.has(type) || isOptionSymbol(symStr);
    if (!isTransfer && !isDivOrInterest && !isTrade) {
      totalOtherFees += net;
    }
  });

  const { openRows, closedRows } = calcCostBasis(filteredTrades, false);
  let totalOptPremium = 0;

  if (isDateFiltered) {
    // 日期筛选下，正股与期权已实现盈亏均汇总全历史预计算的 _realizedPnl，避免跨筛选窗口开平仓的期权算错
    for (const t of filteredTrades) {
      const symStr = String(t['代码'] || '');
      const type = String(t['交易类型'] || '');
      const realized = Number((t as any)._realizedPnl) || 0;
      if (isOptionSymbol(symStr)) {
        totalOptPremium += realized;
      } else if (TRADE_TYPES.has(type)) {
        totalRealized += realized;
      }
    }
  } else {
    for (const r of openRows) {
      totalOptPremium += r.optPremium;
      totalRealized += r.realized;
    }
    for (const r of closedRows) {
      totalOptPremium += r.optPremium;
      totalRealized += r.realized;
    }
  }

  const netProfit = totalRealized + totalOptPremium + totalDivs + totalOtherFees;
  const netDeposits = totalDeposits + totalWithdrawals;
  const totalRoi = netDeposits > 0 ? (netProfit / netDeposits) * 100 : null;
  const openCost = openRows.reduce((acc, r) => acc + r.cost, 0);

  return {
    netProfit,
    totalRealized,
    totalOptPremium,
    totalDivs,
    totalOtherFees,
    totalComm,
    netDeposits,
    totalDeposits,
    totalWithdrawals,
    totalRoi,
    openCost
  };
}


export interface CalendarDayData {
  date: string;
  netPnl: number;
  count: number;
}

export function calculateCalendarHeatmapData(
  trades: Trade[]
): {
  range: [string, string];
  data: [string, number][]; // [YYYY-MM-DD, count]
  dayDetailMap: Record<string, { netPnl: number; count: number }>;
} {
  const dayDetailMap: Record<string, { netPnl: number; count: number }> = {};
  let minDate = '';
  let maxDate = '';

  // 统计每日成交笔数与盈亏
  trades.forEach(t => {
    const type = String(t['交易类型'] || '');
    if (['存款', '取款', 'Deposit', 'Withdrawal', '其它费用', 'Other Fees'].includes(type)) return;
    const rawSym = String(t['代码'] || '');
    if (isNonSecuritiesItem(rawSym)) return;
    const s = getUnderlyingSymbol(rawSym);
    if (!s || isNonSecuritiesItem(s)) return;
    if (!t['日期']) return;
    const dateStr = String(t['日期']).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;

    if (!minDate || dateStr < minDate) minDate = dateStr;
    if (!maxDate || dateStr > maxDate) maxDate = dateStr;

    if (!dayDetailMap[dateStr]) {
      dayDetailMap[dateStr] = { netPnl: 0, count: 0 };
    }
    dayDetailMap[dateStr].count++;

    // 盈亏归因到结算生效日 (对于自然到期归零的期权，归因到到期日 expiryDate；平仓归因到成交日)
    const pnlDateStr = ((t as any)._realizedDate ? String((t as any)._realizedDate).slice(0, 10) : dateStr);
    if (/^\d{4}-\d{2}-\d{2}$/.test(pnlDateStr)) {
      if (!dayDetailMap[pnlDateStr]) {
        dayDetailMap[pnlDateStr] = { netPnl: 0, count: 0 };
      }
      dayDetailMap[pnlDateStr].netPnl += Number((t as any)._realizedPnl || 0);
    }
  });

  const data: [string, number][] = Object.entries(dayDetailMap).map(([date, item]) => [
    date,
    item.count
  ]);

  if (!minDate) {
    const today = new Date().toISOString().slice(0, 10);
    minDate = today;
    maxDate = today;
  }

  return {
    range: [minDate, maxDate],
    data,
    dayDetailMap
  };
}

// ==========================================
// 新增：月度 PnL 矩阵/季节性分析 (Monthly Seasonality Matrix)
// ==========================================

export interface MonthlyMatrixRow {
  year: number;
  months: Record<number, { pnl: number; count: number }>;
  totalPnl: number;
}

export interface MonthlyMatrixData {
  years: number[];
  rows: MonthlyMatrixRow[];
  monthTotals: Record<number, number>;
  grandTotalPnl: number;
  avgMonthlyPnl: number; // 月均已实现收益
  activeMonthsCount: number; // 有交易/结算的有效月份总数
}

const NON_TRADING_TYPES = new Set(['存款', '取款', 'Deposit', 'Withdrawal', '其它费用', 'Other Fees']);

export function calculateMonthlyMatrix(
  trades: Trade[],
  closedRows: ClosedPosition[] = [],
  _openRows: OpenPosition[] = []
): MonthlyMatrixData {
  const yearMap: Record<number, Record<number, { pnl: number; count: number }>> = {};
  const monthTotals: Record<number, number> = {};
  for (let m = 1; m <= 12; m++) monthTotals[m] = 0;

  // 1. 统一过滤出入金、其它费用及非证券项，并优先按 FIFO 打标的交易流水归因月度已实现盈亏与成交笔数
  let hasTradeTaggedPnl = false;

  trades.forEach(t => {
    const type = String(t['交易类型'] || '');
    if (NON_TRADING_TYPES.has(type)) return;
    const rawSym = String(t['代码'] || '');
    if (isNonSecuritiesItem(rawSym)) return;
    const s = getUnderlyingSymbol(rawSym);
    if (!s || isNonSecuritiesItem(s)) return;
    if (!t['日期']) return;

    const d = parseLocalCalendarDate(String(t['日期']));
    if (!d) return;

    const year = d.getFullYear();
    const month = d.getMonth() + 1;

    if (!yearMap[year]) {
      yearMap[year] = {};
      for (let m = 1; m <= 12; m++) {
        yearMap[year][m] = { pnl: 0, count: 0 };
      }
    }
    yearMap[year][month].count += 1;

    const tradePnl = Number((t as any)._realizedPnl);
    if (!isNaN(tradePnl) && tradePnl !== 0) {
      // 按结算日期归集年月收益
      const pnlDateStr = String((t as any)._realizedDate || t['日期']).slice(0, 10);
      const pnlYear = parseInt(pnlDateStr.slice(0, 4), 10);
      const pnlMonth = parseInt(pnlDateStr.slice(5, 7), 10);

      if (!isNaN(pnlYear) && !isNaN(pnlMonth) && pnlMonth >= 1 && pnlMonth <= 12) {
        if (!yearMap[pnlYear]) {
          yearMap[pnlYear] = {};
          for (let m = 1; m <= 12; m++) {
            yearMap[pnlYear][m] = { pnl: 0, count: 0 };
          }
        }

        yearMap[pnlYear][pnlMonth].pnl += tradePnl;
        monthTotals[pnlMonth] += tradePnl;
        hasTradeTaggedPnl = true;
      }
    }
  });

  // 2. 如果交易明细尚未被打标 _realizedPnl，则回退到按平仓行的最终平仓月归因落袋收益
  if (!hasTradeTaggedPnl && closedRows.length > 0) {
    closedRows.forEach(p => {
      if (!p.lastCloseDate || p.lastCloseDate === '-') return;
      const d = parseLocalCalendarDate(p.lastCloseDate);
      if (!d) return;

      const year = d.getFullYear();
      const month = d.getMonth() + 1;

      if (!yearMap[year]) {
        yearMap[year] = {};
        for (let m = 1; m <= 12; m++) {
          yearMap[year][m] = { pnl: 0, count: 0 };
        }
      }

      yearMap[year][month].pnl += p.combinedPnl;
      monthTotals[month] += p.combinedPnl;
    });
  }

  const sortedYears = Object.keys(yearMap).map(Number).sort((a, b) => b - a);
  let grandTotalPnl = 0;

  const rows: MonthlyMatrixRow[] = sortedYears.map(year => {
    let yearTotal = 0;
    const monthsObj: Record<number, { pnl: number; count: number }> = {};
    for (let m = 1; m <= 12; m++) {
      const item = yearMap[year][m];
      const pnlVal = Number(item.pnl.toFixed(2));
      monthsObj[m] = { pnl: pnlVal, count: item.count };
      yearTotal += pnlVal;
    }
    grandTotalPnl += yearTotal;
    return {
      year,
      months: monthsObj,
      totalPnl: Number(yearTotal.toFixed(2))
    };
  });

  for (let m = 1; m <= 12; m++) {
    monthTotals[m] = Number(monthTotals[m].toFixed(2));
  }

  // 计算持仓月数 (首笔交易至最新交易的跨度自然月数)
  let minDateMs = 0;
  let maxDateMs = 0;
  trades.forEach(t => {
    if (!t['日期']) return;
    const parsed = parseLocalCalendarDate(String(t['日期']));
    if (!parsed) return;
    const ms = parsed.getTime();
    if (minDateMs === 0 || ms < minDateMs) minDateMs = ms;
    if (maxDateMs === 0 || ms > maxDateMs) maxDateMs = ms;
  });

  let holdingMonthsCount = 1;
  if (minDateMs > 0 && maxDateMs >= minDateMs) {
    const minD = new Date(minDateMs);
    const maxD = new Date(maxDateMs);
    const yearDiff = maxD.getFullYear() - minD.getFullYear();
    const monthDiff = maxD.getMonth() - minD.getMonth();
    holdingMonthsCount = Math.max(1, yearDiff * 12 + monthDiff + 1);
  }

  const avgMonthlyPnl = grandTotalPnl / holdingMonthsCount;

  return {
    years: sortedYears,
    rows,
    monthTotals,
    grandTotalPnl: Number(grandTotalPnl.toFixed(2)),
    avgMonthlyPnl: Number(avgMonthlyPnl.toFixed(2)),
    activeMonthsCount: holdingMonthsCount
  };
}

// 美股法定休市日清单 (NYSE / NASDAQ 官方休市假日)
export const US_MARKET_HOLIDAYS = new Set([
  // 2024
  '2024-01-01', '2024-01-15', '2024-02-19', '2024-03-29', '2024-05-27', '2024-06-19', '2024-07-04', '2024-09-02', '2024-11-28', '2024-12-25',
  // 2025
  '2025-01-01', '2025-01-20', '2025-02-17', '2025-04-18', '2025-05-26', '2025-06-19', '2025-07-04', '2025-09-01', '2025-11-27', '2025-12-25',
  // 2026
  '2026-01-01', '2026-01-19', '2026-02-16', '2026-04-03', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25',
  // 2027
  '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24',
  // 2028
  '2028-01-17', '2028-02-21', '2028-04-14', '2028-05-29', '2028-06-19', '2028-07-04', '2028-09-04', '2028-11-23', '2028-12-25'
]);

// 按本地日历解析 YYYY-MM-DD，避免 new Date('YYYY-MM-DD') 按 UTC 解析导致西半球时区偏移一天
function parseLocalCalendarDate(raw: string): Date | null {
  const m = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  const dt = new Date(raw);
  return isNaN(dt.getTime()) ? null : dt;
}

// 计算闭区间起止日期之间的美股法定开盘交易日天数 (扣除周末与节假日)
export function countUsTradingDays(startStr: string, endStr: string): number {
  if (!startStr || !endStr) return 0;
  let curr = parseLocalCalendarDate(startStr);
  let end = parseLocalCalendarDate(endStr);
  if (!curr || !end) return 0;
  if (curr > end) {
    [curr, end] = [end, curr];
  }

  let tradingDays = 0;
  while (curr <= end) {
    const day = curr.getDay();
    const pad = (n: number) => String(n).padStart(2, '0');
    const iso = `${curr.getFullYear()}-${pad(curr.getMonth() + 1)}-${pad(curr.getDate())}`;
    // 排除周末 (0=周日, 6=周六) 及美股休市假日
    if (day !== 0 && day !== 6 && !US_MARKET_HOLIDAYS.has(iso)) {
      tradingDays++;
    }
    curr.setDate(curr.getDate() + 1);
  }
  return tradingDays;
}

// 资金加权内部年化收益率 (XIRR / Money-Weighted Rate of Return)
// 使用牛顿-拉夫逊法 (Newton-Raphson) 求解，并在发散时退化为二分法 (Bisection) 保证收敛
export function calculateXirr(
  cashFlows: { date: string; amount: number }[]
): number | null {
  if (!cashFlows || cashFlows.length < 2) return null;

  // 过滤有效合法日期，预解析时间戳后按时间递增正序排列（避免 sort 比较器反复 new Date）
  const sorted: { ts: number; amount: number }[] = [];
  for (let i = 0; i < cashFlows.length; i++) {
    const cf = cashFlows[i];
    if (!cf.date || Math.abs(cf.amount) <= 1e-6) continue;
    const ts = Date.parse(cf.date);
    if (!isNaN(ts)) sorted.push({ ts, amount: cf.amount });
  }
  sorted.sort((a, b) => a.ts - b.ts);

  if (sorted.length < 2) return null;

  // 必须同时存在资金流出与资金流入 (正负现金流)
  const hasPos = sorted.some(c => c.amount > 0);
  const hasNeg = sorted.some(c => c.amount < 0);
  if (!hasPos || !hasNeg) return null;

  const d0 = sorted[0].ts;
  if (sorted[sorted.length - 1].ts <= d0) return null;
  const MS_PER_YEAR = 1000 * 60 * 60 * 24 * 365;
  const times = sorted.map(c => (c.ts - d0) / MS_PER_YEAR);

  // 净现值 NPV(r)
  function npv(r: number): number {
    let sum = 0;
    for (let i = 0; i < sorted.length; i++) {
      const t = times[i];
      sum += sorted[i].amount / Math.pow(1 + r, t);
    }
    return sum;
  }

  // 导数 dNPV(r)
  function dNpv(r: number): number {
    let sum = 0;
    for (let i = 0; i < sorted.length; i++) {
      const t = times[i];
      sum -= (t * sorted[i].amount) / Math.pow(1 + r, t + 1);
    }
    return sum;
  }

  // 1. 牛顿-拉夫逊法迭代
  let rate = 0.1;
  for (let iter = 0; iter < 100; iter++) {
    const val = npv(rate);
    if (Math.abs(val) < 1e-6) return rate;
    const deriv = dNpv(rate);
    if (Math.abs(deriv) < 1e-10) break;
    const nextRate = rate - val / deriv;
    if (isNaN(nextRate) || nextRate <= -0.999) break;
    if (Math.abs(nextRate - rate) < 1e-7) return nextRate;
    rate = nextRate;
  }

  // 2. 二分法兜底保证数值稳定性
  let low = -0.99;
  let high = 5.0;
  let fLow = npv(low);
  let fHigh = npv(high);

  if (fLow * fHigh > 0) {
    high = 20.0;
    fHigh = npv(high);
    if (fLow * fHigh > 0) return null;
  }

  for (let iter = 0; iter < 100; iter++) {
    const mid = (low + high) / 2;
    const fMid = npv(mid);
    if (Math.abs(fMid) < 1e-6 || (high - low) < 1e-7) return mid;
    if (fLow * fMid < 0) {
      high = mid;
      fHigh = fMid;
    } else {
      low = mid;
      fLow = fMid;
    }
  }

  return (low + high) / 2;
}
