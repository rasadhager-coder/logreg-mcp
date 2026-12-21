const USER_AGENT =
  "Mozilla/5.0 (compatible; LogRegMCP/1.0; +https://developers.cloudflare.com/workers/)";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version, Authorization",
  "Access-Control-Expose-Headers": "Mcp-Session-Id",
};

const MS_PER_YEAR = 31557600000.0;
const MS_PER_DAY = 86400000.0;
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 60;

// Simpan respons ter-resolve (bukan Promise) agar aman lintas request di Workers.
const DATA_CACHE = new Map();

const DEFAULT_CRYPTO_WATCHLIST = ["BTC", "ETH", "SOL", "NEAR", "HYPE", "SUI", "ZEC"];
const DEFAULT_MACRO_WATCHLIST = [
  "US10Y",
  "US02Y",
  "T10Y2Y",
  "DXY",
  "USDJPY",
  "USDIDR",
  "BRENT",
  "XAUUSD",
  "NDX",
];

// Alias default. Bisa di-override pakai prefix: binance:SYM, hl:SYM, yahoo:TICKER, fred:ID
const SYMBOL_ALIASES = {
  BTC: {
    label: "Bitcoin (BTCUSDT)",
    isCrypto: true,
    providers: [
      { type: "binance", symbol: "BTCUSDT" },
      { type: "yahoo", symbol: "BTC-USD" },
    ],
  },
  BTCUSDT: {
    label: "Bitcoin (BTCUSDT)",
    isCrypto: true,
    providers: [{ type: "binance", symbol: "BTCUSDT" }],
  },
  BTCUSD: {
    label: "Bitcoin (BTC-USD)",
    isCrypto: true,
    providers: [
      { type: "yahoo", symbol: "BTC-USD" },
      { type: "binance", symbol: "BTCUSDT" },
    ],
  },
  ETH: {
    label: "Ethereum (ETHUSDT)",
    isCrypto: true,
    providers: [
      { type: "binance", symbol: "ETHUSDT" },
      { type: "yahoo", symbol: "ETH-USD" },
    ],
  },
  ETHUSD: {
    label: "Ethereum (ETH-USD)",
    isCrypto: true,
    providers: [
      { type: "yahoo", symbol: "ETH-USD" },
      { type: "binance", symbol: "ETHUSDT" },
    ],
  },
  SOL: {
    label: "Solana (SOLUSDT)",
    isCrypto: true,
    providers: [
      { type: "binance", symbol: "SOLUSDT" },
      { type: "yahoo", symbol: "SOL-USD" },
    ],
  },
  NEAR: {
    label: "NEAR Protocol (NEARUSDT)",
    isCrypto: true,
    providers: [
      { type: "binance", symbol: "NEARUSDT" },
      { type: "yahoo", symbol: "NEAR-USD" },
    ],
  },
  HYPE: {
    label: "Hyperliquid (HYPE Perp)",
    isCrypto: true,
    providers: [{ type: "hyperliquid", symbol: "HYPE" }],
  },
  SUI: {
    label: "Sui (SUIUSDT)",
    isCrypto: true,
    providers: [
      { type: "binance", symbol: "SUIUSDT" },
      { type: "hyperliquid", symbol: "SUI" },
    ],
  },
  ZEC: {
    label: "Zcash (ZECUSDT)",
    isCrypto: true,
    providers: [
      { type: "binance", symbol: "ZECUSDT" },
      { type: "yahoo", symbol: "ZEC-USD" },
    ],
  },
  US10Y: {
    label: "US 10Y Treasury Yield (%)",
    isCrypto: false,
    providers: [
      { type: "fred", symbol: "DGS10" },
      { type: "yahoo", symbol: "^TNX" },
    ],
  },
  US02Y: {
    label: "US 2Y Treasury Yield (%)",
    isCrypto: false,
    providers: [{ type: "fred", symbol: "DGS2" }],
  },
  US30Y: {
    label: "US 30Y Treasury Yield (%)",
    isCrypto: false,
    providers: [
      { type: "fred", symbol: "DGS30" },
      { type: "yahoo", symbol: "^TYX" },
    ],
  },
  T10Y2Y: {
    label: "US 10Y-2Y Spread (%)",
    isCrypto: false,
    recommendLinear: true,
    providers: [{ type: "fred", symbol: "T10Y2Y" }],
  },
  "2S10S": {
    label: "US 10Y-2Y Spread (%)",
    isCrypto: false,
    recommendLinear: true,
    providers: [{ type: "fred", symbol: "T10Y2Y" }],
  },
  FEDFUNDS: {
    label: "Effective Fed Funds Rate (%)",
    isCrypto: false,
    providers: [{ type: "fred", symbol: "FEDFUNDS" }],
  },
  STICKYCPI: {
    label: "Atlanta Fed Sticky CPI (YoY %)",
    isCrypto: false,
    recommendLinear: true,
    providers: [{ type: "fred", symbol: "STICKCPIM157SFRBATL" }],
  },
  HYOAS: {
    label: "US High Yield OAS (%)",
    isCrypto: false,
    providers: [{ type: "fred", symbol: "BAMLH0A0HYM2" }],
  },
  BAMLH0A0HYM2: {
    label: "US High Yield OAS (%)",
    isCrypto: false,
    providers: [{ type: "fred", symbol: "BAMLH0A0HYM2" }],
  },
  VIX: {
    label: "CBOE VIX",
    isCrypto: false,
    providers: [
      { type: "fred", symbol: "VIXCLS" },
      { type: "yahoo", symbol: "^VIX" },
    ],
  },
  DXY: {
    label: "US Dollar Index (DXY)",
    isCrypto: false,
    providers: [
      { type: "yahoo", symbol: "DX-Y.NYB" },
      { type: "fred", symbol: "DTWEXBGS" },
    ],
  },
  USDJPY: {
    label: "USD/JPY",
    isCrypto: false,
    providers: [
      { type: "fred", symbol: "DEXJPUS" },
      { type: "yahoo", symbol: "JPY=X" },
    ],
  },
  USDIDR: {
    label: "USD/IDR",
    isCrypto: false,
    providers: [{ type: "yahoo", symbol: "IDR=X" }],
  },
  BRENT: {
    label: "Brent Crude Oil (USD)",
    isCrypto: false,
    providers: [
      { type: "fred", symbol: "DCOILBRENTEU" },
      { type: "yahoo", symbol: "BZ=F" },
    ],
  },
  GOLD: {
    label: "Gold Futures (USD)",
    isCrypto: false,
    providers: [{ type: "yahoo", symbol: "GC=F" }],
  },
  XAUUSD: {
    label: "Gold Futures (USD)",
    isCrypto: false,
    providers: [{ type: "yahoo", symbol: "GC=F" }],
  },
  NDX: {
    label: "Nasdaq-100 Index",
    isCrypto: false,
    providers: [{ type: "yahoo", symbol: "^NDX" }],
  },
  SPX: {
    label: "S&P 500 Index",
    isCrypto: false,
    providers: [
      { type: "yahoo", symbol: "^GSPC" },
      { type: "fred", symbol: "SP500" },
    ],
  },
};

const TOOLS = [
  {
    name: "logreg_analyze",
    description:
      "Calculate exact Raoul Pal Log Regression & Z-Score (ported 1:1 from custom Pine Script v5: OLS log regression, population stdDev, annualized vol, bands, hurdle check, debounced signals) for a crypto or macro symbol.",
    inputSchema: {
      type: "object",
      properties: {
        symbol: {
          type: "string",
          description:
            'Alias (e.g. "BTC", "BTCUSD", "ETH", "SOL", "NEAR", "HYPE", "SUI", "ZEC", "US10Y", "T10Y2Y", "DXY", "USDIDR", "BRENT", "XAUUSD", "NDX") or explicit prefix ("binance:BTCUSDT", "hl:HYPE", "yahoo:^TNX", "fred:DGS10")',
        },
        timeframe: {
          type: "string",
          enum: ["1w", "1M", "1d"],
          description: 'Timeframe candle: "1w" (default), "1M" (monthly), or "1d" (daily)',
        },
        start_date: {
          type: "string",
          description: 'Optional custom start date "YYYY-MM-DD" (matches useCustomStart in Pine)',
        },
        end_date: {
          type: "string",
          description: 'Optional custom end date "YYYY-MM-DD" (matches useCustomEnd in Pine)',
        },
        sd1: { type: "number", description: "Inner band SD (default 1.0)" },
        sd2: { type: "number", description: "Mid band SD (default 1.5)" },
        sd3: { type: "number", description: "Outer band SD (default 2.0)" },
        proj_months: {
          type: "number",
          description: "Forward projection in months (default 12, range 0-60)",
        },
        hurdle_id: {
          type: "number",
          description: "Local ID hurdle rate %/year (default 14.0)",
        },
        mode: {
          type: "string",
          enum: ["log", "linear"],
          description:
            '"log" (default, exact Pine Script) or "linear" (recommended for spreads that go <= 0 such as T10Y2Y)',
        },
        closed_only: {
          type: "boolean",
          description: "Exclude current still-open candle/period (default false, matches TV live bar)",
        },
        source: {
          type: "string",
          enum: ["auto", "binance", "hyperliquid", "yahoo", "fred"],
          description: 'Force a specific data provider (default "auto")',
        },
      },
      required: ["symbol"],
    },
  },
  {
    name: "logreg_batch",
    description:
      "Run RP LogReg & Z-Score across up to 10 symbols in one call (compact dashboard output sorted by z_score ascending).",
    inputSchema: {
      type: "object",
      properties: {
        symbols: {
          type: "string",
          description:
            'Comma-separated symbols (default "BTC,ETH,SOL,NEAR,HYPE,SUI,ZEC"), max 10 per call',
        },
        timeframe: {
          type: "string",
          enum: ["1w", "1M", "1d"],
          description: 'Default "1w"',
        },
        start_date: { type: "string", description: 'Optional "YYYY-MM-DD"' },
        end_date: { type: "string", description: 'Optional "YYYY-MM-DD"' },
        sd1: { type: "number" },
        sd2: { type: "number" },
        sd3: { type: "number" },
        hurdle_id: { type: "number" },
        mode: { type: "string", enum: ["log", "linear"] },
        closed_only: { type: "boolean" },
      },
    },
  },
  {
    name: "logreg_watchlist_macro_crypto",
    description:
      "Preset RP LogReg scan for DAILY SCAN: crypto watchlist, macro watchlist, or both.",
    inputSchema: {
      type: "object",
      properties: {
        group: {
          type: "string",
          enum: ["crypto", "macro", "all"],
          description: 'Preset group (default "crypto")',
        },
        timeframe: {
          type: "string",
          enum: ["1w", "1M", "1d"],
          description: 'Default "1w"',
        },
        closed_only: { type: "boolean", description: "Default false" },
        hurdle_id: { type: "number", description: "Default 14.0" },
      },
    },
  },
  {
    name: "logreg_custom_series",
    description:
      "Run exact RP LogReg & Z-Score math on caller-supplied timestamp/value points (0 external requests; ideal for custom ratios like TOTAL/NDX or FRED series fetched via Macro MCP).",
    inputSchema: {
      type: "object",
      properties: {
        symbol: { type: "string", description: 'Display label, e.g. "TOTAL/NDX"' },
        points: {
          type: "array",
          description: 'Array of { "t": "YYYY-MM-DD" or epoch ms, "v": number }',
          items: {
            type: "object",
            properties: {
              t: { type: ["string", "number"] },
              v: { type: "number" },
            },
            required: ["t", "v"],
          },
        },
        timeframe: { type: "string", enum: ["1w", "1M", "1d"], description: 'Default "1w"' },
        is_crypto: { type: "boolean", description: "Affects 1d annVol (365 vs 252). Default true." },
        start_date: { type: "string" },
        end_date: { type: "string" },
        sd1: { type: "number" },
        sd2: { type: "number" },
        sd3: { type: "number" },
        proj_months: { type: "number" },
        hurdle_id: { type: "number" },
        mode: { type: "string", enum: ["log", "linear"] },
      },
      required: ["points"],
    },
  },
  {
    name: "logreg_presets_list",
    description:
      "List supported symbol aliases, provider chains, default Pine Script parameters, and watchlists (0 external requests).",
    inputSchema: { type: "object", properties: {} },
  },
];

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...CORS_HEADERS, ...extraHeaders },
  });
}

function cacheGet(key) {
  const hit = DATA_CACHE.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts > CACHE_TTL_MS) {
    DATA_CACHE.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key, value) {
  if (DATA_CACHE.has(key)) DATA_CACHE.delete(key);
  DATA_CACHE.set(key, { ts: Date.now(), value });
  while (DATA_CACHE.size > MAX_CACHE_ENTRIES) {
    const oldest = DATA_CACHE.keys().next().value;
    if (oldest === undefined) break;
    DATA_CACHE.delete(oldest);
  }
}

function clamp(val, min, max) {
  return Math.min(Math.max(val, min), max);
}

function clampNum(raw, fallback, min, max) {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return clamp(n, min, max);
}

function roundNum(val, decimals = 2) {
  if (!Number.isFinite(val)) return null;
  const f = 10 ** decimals;
  return Math.round(val * f) / f;
}

function roundPrice(val) {
  if (!Number.isFinite(val)) return null;
  const a = Math.abs(val);
  if (a >= 10) return roundNum(val, 2);
  if (a >= 1) return roundNum(val, 4);
  if (a >= 0.01) return roundNum(val, 5);
  return roundNum(val, 6);
}

function normalizeTimeframe(raw) {
  const s = String(raw || "1w").trim();
  if (/^(1d|d|daily)$/i.test(s)) return "1d";
  if (/^(1M|1m|mo|1mo|monthly)$/.test(s)) return "1M";
  return "1w";
}

function parseDateMs(raw, isEnd = false) {
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw < 1e12 ? raw * 1000 : raw;
  }
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const ms = Date.parse(`${s}T${isEnd ? "23:59:59.999" : "00:00:00.000"}Z`);
    return Number.isFinite(ms) ? ms : null;
  }
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? ms : null;
}

function isoDate(tsMs) {
  return new Date(tsMs).toISOString().slice(0, 10);
}

async function fetchJsonOrText(url, { method = "GET", body = null, accept = "application/json", timeoutMs = 10000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method,
      signal: controller.signal,
      headers: {
        "User-Agent": USER_AGENT,
        Accept: accept,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} dari ${url.split("?")[0]}`);
    }
    return await res.text();
  } catch (err) {
    if (err?.name === "AbortError") {
      throw new Error(`Timeout (${timeoutMs}ms) dari ${url.split("?")[0]}`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function dedupeSortBars(bars) {
  const m = new Map();
  for (const b of bars) {
    if (!Number.isFinite(b.t) || !Number.isFinite(b.c)) continue;
    m.set(b.t, b);
  }
  return [...m.values()].sort((a, b) => a.t - b.t);
}

function resampleBars(bars, tf) {
  const sorted = dedupeSortBars(bars);
  if (tf === "1d") return sorted;

  const buckets = new Map();
  for (const b of sorted) {
    const d = new Date(b.t);
    let key;
    if (tf === "1w") {
      const day = (d.getUTCDay() + 6) % 7; // Senin=0 .. Minggu=6
      key = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day);
    } else {
      key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
    }
    buckets.set(key, b); // simpan bar terakhir di tiap minggu/bulan
  }
  return [...buckets.values()].sort((a, b) => a.t - b.t);
}

// ── PROVIDER FETCHERS ─────────────────────────────────────────────────────────

async function fetchBinanceKlines(symbol, tf, { startMs = null, endMs = null, closedOnly = false, maxDailyPages = 4 } = {}) {
  const interval = tf === "1M" ? "1M" : tf === "1w" ? "1w" : "1d";
  const maxPages = tf === "1d" ? maxDailyPages : 1;
  const bases = ["https://data-api.binance.vision", "https://api.binance.com"];
  const now = Date.now();
  let lastErr;

  for (const base of bases) {
    try {
      const all = [];
      let cursorEnd = endMs || null;
      for (let page = 0; page < maxPages; page++) {
        const params = new URLSearchParams({ symbol, interval, limit: "1000" });
        if (cursorEnd) params.set("endTime", String(Math.floor(cursorEnd)));
        const txt = await fetchJsonOrText(`${base}/api/v3/klines?${params.toString()}`);
        const rows = JSON.parse(txt);
        if (!Array.isArray(rows) || rows.length === 0) break;

        for (const r of rows) {
          const openMs = Number(r[0]);
          const closeVal = Number(r[4]);
          const closeMs = Number(r[6]);
          if (closedOnly && closeMs > now) continue;
          if (Number.isFinite(openMs) && Number.isFinite(closeVal)) {
            all.push({ t: openMs, c: closeVal });
          }
        }

        const oldest = Number(rows[0][0]);
        if (rows.length < 1000) break;
        if (startMs && oldest <= startMs) break;
        cursorEnd = oldest - 1;
      }

      const out = dedupeSortBars(all);
      if (out.length === 0) throw new Error(`Binance kosong untuk ${symbol}`);
      return { bars: out, source_used: `${base.includes("vision") ? "binance_vision" : "binance"}:${symbol}` };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error(`Binance gagal untuk ${symbol}`);
}

async function fetchHyperliquidCandles(coin, tf, { startMs = null, endMs = null, closedOnly = false } = {}) {
  const interval = tf === "1M" ? "1M" : tf === "1w" ? "1w" : "1d";
  const now = Date.now();
  const body = {
    type: "candleSnapshot",
    req: {
      coin,
      interval,
      startTime: startMs || Date.UTC(2020, 0, 1),
      endTime: endMs || now,
    },
  };
  const txt = await fetchJsonOrText("https://api.hyperliquid.xyz/info", {
    method: "POST",
    body,
  });
  const rows = JSON.parse(txt);
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error(`Hyperliquid kosong untuk ${coin}`);
  }
  const bars = [];
  for (const r of rows) {
    const t = Number(r.t);
    const T = Number(r.T);
    const c = Number(r.c);
    if (closedOnly && Number.isFinite(T) && T > now) continue;
    if (Number.isFinite(t) && Number.isFinite(c)) bars.push({ t, c });
  }
  const out = dedupeSortBars(bars);
  if (out.length === 0) throw new Error(`Hyperliquid tanpa data valid untuk ${coin}`);
  return { bars: out, source_used: `hyperliquid_perp:${coin}` };
}

async function fetchYahooChart(ticker, tf, { startMs = null, endMs = null, closedOnly = false } = {}) {
  const interval = tf === "1M" ? "1mo" : tf === "1w" ? "1wk" : "1d";
  const nowSec = Math.floor(Date.now() / 1000);
  const params = new URLSearchParams({ interval });

  if (startMs) {
    params.set("period1", String(Math.floor(startMs / 1000)));
    params.set("period2", String(endMs ? Math.floor(endMs / 1000) : nowSec));
  } else if (tf === "1d") {
    params.set("range", "10y");
  } else if (tf === "1w") {
    // Gunakan period1 eksplisit agar Yahoo tidak meng-downsample range=max menjadi bulanan (1mo)
    const defaultStartSec = /-USD$/i.test(ticker)
      ? Math.floor(Date.UTC(2014, 0, 1) / 1000)
      : Math.floor(Date.UTC(1985, 0, 1) / 1000);
    params.set("period1", String(defaultStartSec));
    params.set("period2", String(endMs ? Math.floor(endMs / 1000) : nowSec));
  } else {
    params.set("range", "max");
  }

  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?${params.toString()}`;
  const txt = await fetchJsonOrText(url);
  const json = JSON.parse(txt);
  const res = json?.chart?.result?.[0];
  if (!res) {
    const errDesc = json?.chart?.error?.description || "chart result kosong";
    throw new Error(`Yahoo gagal untuk ${ticker}: ${errDesc}`);
  }

  const timestamps = res.timestamp || [];
  const closes = res.indicators?.quote?.[0]?.close || [];
  const bars = [];
  for (let i = 0; i < timestamps.length; i++) {
    const ts = Number(timestamps[i]);
    const c = closes[i];
    if (c === null || c === undefined) continue;
    const cv = Number(c);
    if (Number.isFinite(ts) && Number.isFinite(cv)) {
      bars.push({ t: ts * 1000, c: cv });
    }
  }
  let out = dedupeSortBars(bars);
  if (closedOnly && out.length > 1) {
    const last = out[out.length - 1];
    const periodMs = tf === "1M" ? 30 * MS_PER_DAY : tf === "1w" ? 7 * MS_PER_DAY : MS_PER_DAY;
    if (Date.now() - last.t < periodMs) out = out.slice(0, -1);
  }
  if (out.length === 0) throw new Error(`Yahoo kosong untuk ${ticker}`);
  return { bars: out, source_used: `yahoo:${ticker}` };
}

async function fetchFredSeries(seriesId, tf, env) {
  let rawBars = [];
  let sourceTag = `fred_csv:${seriesId}`;
  const apiKey = String(env?.FRED_API_KEY || "").trim();

  if (apiKey) {
    try {
      const url = `https://api.stlouisfed.org/fred/series/observations?series_id=${encodeURIComponent(seriesId)}&api_key=${encodeURIComponent(apiKey)}&file_type=json`;
      const txt = await fetchJsonOrText(url);
      const data = JSON.parse(txt);
      const obs = data?.observations || [];
      for (const o of obs) {
        if (!o.date || !o.value || o.value === ".") continue;
        const t = Date.parse(`${o.date}T00:00:00.000Z`);
        const c = Number(o.value);
        if (Number.isFinite(t) && Number.isFinite(c)) rawBars.push({ t, c });
      }
      if (rawBars.length > 0) {
        sourceTag = `fred_api:${seriesId}`;
      }
    } catch {
      // Fallback otomatis ke CSV publik FRED bila API key bermasalah / HTTP 400
      rawBars = [];
    }
  }

  if (rawBars.length === 0) {
    const url = `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${encodeURIComponent(seriesId)}`;
    const csv = await fetchJsonOrText(url, { accept: "text/csv,text/plain,*/*" });
    const lines = csv.split(/\r?\n/);
    for (const line of lines) {
      const m = line.match(/^(\d{4}-\d{2}-\d{2}),([^,\s]+)/);
      if (!m || m[2] === ".") continue;
      const t = Date.parse(`${m[1]}T00:00:00.000Z`);
      const c = Number(m[2]);
      if (Number.isFinite(t) && Number.isFinite(c)) rawBars.push({ t, c });
    }
    sourceTag = `fred_csv:${seriesId}`;
  }

  if (rawBars.length === 0) throw new Error(`FRED kosong untuk ${seriesId}`);
  const bars = resampleBars(rawBars, tf);
  return { bars, source_used: sourceTag };
}

function resolveSymbolSpec(rawSymbol, forceSource = "auto") {
  const input = String(rawSymbol || "").trim();
  if (!input) throw new Error("Parameter 'symbol' wajib diisi.");

  const prefixed = input.match(/^(binance|hl|hyperliquid|yahoo|fred):(.+)$/i);
  if (prefixed) {
    const p = prefixed[1].toLowerCase();
    const sym = prefixed[2].trim();
    const type = p === "hl" ? "hyperliquid" : p;
    return {
      key: input.toUpperCase(),
      label: input,
      isCrypto: type === "binance" || type === "hyperliquid",
      recommendLinear: false,
      providers: [{ type, symbol: sym }],
    };
  }

  const upper = input.toUpperCase();
  let spec = SYMBOL_ALIASES[upper];
  if (!spec) {
    spec = {
      key: upper,
      label: upper,
      isCrypto: true,
      recommendLinear: false,
      providers: [
        { type: "binance", symbol: upper.endsWith("USDT") ? upper : `${upper}USDT` },
        { type: "hyperliquid", symbol: upper.replace(/USDT$/, "") },
        { type: "yahoo", symbol: `${upper}-USD` },
      ],
    };
  } else {
    spec = { key: upper, ...spec };
  }

  if (forceSource && forceSource !== "auto") {
    const filtered = spec.providers.filter((pr) => pr.type === forceSource);
    if (filtered.length > 0) {
      spec = { ...spec, providers: filtered };
    } else {
      spec = { ...spec, providers: [{ type: forceSource, symbol: upper }] };
    }
  }
  return spec;
}

async function fetchSymbolBars(spec, tf, { startMs, endMs, closedOnly, maxDailyPages, env }) {
  const cacheKey = `${spec.key}|${tf}|${startMs || ""}|${endMs || ""}|${closedOnly ? 1 : 0}|${maxDailyPages}|${spec.providers.map((p) => `${p.type}:${p.symbol}`).join(",")}`;
  const cached = cacheGet(cacheKey);
  if (cached) return { ...cached, cached: true };

  const attempts = [];
  for (const pr of spec.providers) {
    try {
      let res;
      if (pr.type === "binance") {
        res = await fetchBinanceKlines(pr.symbol, tf, { startMs, endMs, closedOnly, maxDailyPages });
      } else if (pr.type === "hyperliquid") {
        res = await fetchHyperliquidCandles(pr.symbol, tf, { startMs, endMs, closedOnly });
      } else if (pr.type === "yahoo") {
        res = await fetchYahooChart(pr.symbol, tf, { startMs, endMs, closedOnly });
      } else if (pr.type === "fred") {
        res = await fetchFredSeries(pr.symbol, tf, env);
      } else {
        throw new Error(`Provider tidak dikenal: ${pr.type}`);
      }
      cacheSet(cacheKey, res);
      return { ...res, cached: false };
    } catch (err) {
      attempts.push(`${pr.type}(${pr.symbol}): ${err.message}`);
    }
  }
  throw new Error(`Semua provider gagal untuk ${spec.key} -> ${attempts.join(" | ")}`);
}

// ── CORE MATH: PORT 1:1 DARI PINE SCRIPT "RP LogReg" ──────────────────────────

function computeRpLogReg(rawBars, opts = {}) {
  const tf = opts.timeframe || "1w";
  const mode = opts.mode === "linear" ? "linear" : "log";
  const isCrypto = opts.isCrypto !== false;
  const sd1 = clampNum(opts.sd1, 1.0, 0.1, 10);
  const sd2 = clampNum(opts.sd2, 1.5, 0.1, 10);
  const sd3 = clampNum(opts.sd3, 2.0, 0.1, 10);
  const projMonths = Math.round(clampNum(opts.projMonths, 12, 0, 60));
  const hurdleID = clampNum(opts.hurdleID, 14.0, 0, 500);
  const startMs = opts.startMs || null;
  const endMs = opts.endMs || null;

  const sorted = dedupeSortBars(rawBars);

  // Volatilitas tahunan (identik Pine: ta.stdev(logRet, volLen) * sqrt(periodsPerYear) * 100)
  // Note: Pine ta.stdev default biased=true (pembagi N populasi).
  const volLen = tf === "1M" ? 12 : tf === "1w" ? 52 : 90;
  const periodsPerYear =
    tf === "1M" ? 12.0 : tf === "1w" ? 52.0 : isCrypto ? 365.0 : 252.0;

  const logRets = [];
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const cur = sorted[i];
    if (endMs && cur.t > endMs) break;
    if (prev.c > 0 && cur.c > 0) {
      logRets.push(Math.log(cur.c / prev.c));
    }
  }
  let annVol = null;
  if (logRets.length >= volLen) {
    const slice = logRets.slice(-volLen);
    let sumR = 0;
    for (const r of slice) sumR += r;
    const meanR = sumR / slice.length;
    let varR = 0;
    for (const r of slice) varR += (r - meanR) ** 2;
    annVol = Math.sqrt(varR / slice.length) * Math.sqrt(periodsPerYear) * 100.0;
  }

  // Kumpulkan data dalam rentang
  const tArr = [];
  const yArr = [];
  const cArr = [];
  let skippedNonPositive = 0;

  for (const b of sorted) {
    if (startMs && b.t < startMs) continue;
    if (endMs && b.t > endMs) continue;
    if (!Number.isFinite(b.c)) continue;
    if (mode === "log" && b.c <= 0) {
      skippedNonPositive++;
      continue;
    }
    tArr.push(b.t);
    yArr.push(mode === "linear" ? b.c : Math.log(b.c));
    cArr.push(b.c);
  }

  const n = tArr.length;
  if (n < 3) {
    throw new Error(`Data < 3 bar (ditemukan ${n} bar valid dalam mode ${mode}).`);
  }

  const t0 = tArr[0];
  const tLast = tArr[n - 1];
  const srcLast = cArr[n - 1];

  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += (tArr[i] - t0) / MS_PER_YEAR;
    sumY += yArr[i];
  }
  const meanX = sumX / n;
  const meanY = sumY / n;

  let covXY = 0;
  let varX = 0;
  let varY = 0;
  for (let i = 0; i < n; i++) {
    const dx = (tArr[i] - t0) / MS_PER_YEAR - meanX;
    const dy = yArr[i] - meanY;
    covXY += dx * dy;
    varX += dx * dx;
    varY += dy * dy;
  }
  if (varX <= 0) {
    throw new Error("Varians waktu bernilai 0 (semua bar memiliki timestamp sama).");
  }

  const slope = covXY / varX;
  const intercept = meanY - slope * meanX;

  let sumResSq = 0;
  for (let i = 0; i < n; i++) {
    const xi = (tArr[i] - t0) / MS_PER_YEAR;
    const res = yArr[i] - (intercept + slope * xi);
    sumResSq += res * res;
  }

  const stdDev = Math.sqrt(sumResSq / n); // populasi (identik Pine)
  const r2 = varY > 0 ? 1.0 - sumResSq / varY : 0.0;
  const cagr =
    mode === "log" ? (Math.exp(clamp(slope, -10.0, 10.0)) - 1.0) * 100.0 : null;

  const calcVal = (tVal, off) => {
    const y = intercept + slope * ((tVal - t0) / MS_PER_YEAR) + off;
    return mode === "linear" ? y : Math.exp(clamp(y, -50.0, 50.0));
  };

  // Debounced buy/trim signals (identik state machine di Pine)
  const signals = [];
  if (stdDev > 0) {
    let armedB1 = true;
    let armedB2 = true;
    let armedB3 = true;
    let armedS2 = true;
    let armedS3 = true;

    for (let i = 0; i < n; i++) {
      const ti = tArr[i];
      const yi = yArr[i];
      const xi = (ti - t0) / MS_PER_YEAR;
      const zi = (yi - (intercept + slope * xi)) / stdDev;

      if (zi > -sd1 * 0.5) armedB1 = true;
      if (zi > -sd2 * 0.5) armedB2 = true;
      if (zi > -sd3 * 0.5) armedB3 = true;
      if (zi < sd2 * 0.5) armedS2 = true;
      if (zi < sd3 * 0.5) armedS3 = true;

      let sig = null;
      if (zi <= -sd3 && armedB3) {
        sig = "DEEP BUY";
        armedB3 = false;
        armedB2 = false;
        armedB1 = false;
      } else if (zi <= -sd2 && armedB2) {
        sig = "BUY";
        armedB2 = false;
        armedB1 = false;
      } else if (zi <= -sd1 && armedB1) {
        sig = "ACCUM";
        armedB1 = false;
      } else if (zi >= sd3 && armedS3) {
        sig = "OVERBOUGHT";
        armedS3 = false;
        armedS2 = false;
      } else if (zi >= sd2 && armedS2) {
        sig = "TRIM";
        armedS2 = false;
      }

      if (sig) {
        signals.push({
          date: isoDate(ti),
          price: roundPrice(cArr[i]),
          z_score: roundNum(zi, 2),
          signal: sig,
        });
      }
    }
  }

  // Evaluasi bar terkini
  const xNow = (tLast - t0) / MS_PER_YEAR;
  const yHatNow = intercept + slope * xNow;
  const yNow = mode === "linear" ? srcLast : Math.log(Math.max(srcLast, 1e-12));
  const fvNow = calcVal(tLast, 0.0);
  const zNow = stdDev > 0 ? (yNow - yHatNow) / stdDev : 0.0;
  const pctDiff =
    mode === "log" && fvNow > 0 ? ((srcLast / fvNow) - 1.0) * 100.0 : null;

  const zone =
    zNow <= -sd3
      ? "DEEP BUY"
      : zNow <= -sd2
        ? `BUY (-${sd2} SD)`
        : zNow <= -sd1
          ? `ACCUM (-${sd1} SD)`
          : zNow >= sd3
            ? "OVERBOUGHT"
            : zNow >= sd2
              ? `TRIM (+${sd2} SD)`
              : "FAIR / CHOP";

  const tProj = tLast + projMonths * 30.4375 * MS_PER_DAY;
  const fvProj = projMonths > 0 ? calcVal(tProj, 0.0) : null;

  return {
    timeframe: tf,
    mode,
    bars_count: n,
    ...(skippedNonPositive > 0 ? { bars_skipped_nonpositive: skippedNonPositive } : {}),
    start_used: isoDate(t0),
    end_used: isoDate(tLast),
    last_price: roundPrice(srcLast),
    z_score: roundNum(zNow, 2),
    zone,
    vs_fair_value_pct: pctDiff !== null ? roundNum(pctDiff, 1) : null,
    cagr_pct: cagr !== null ? roundNum(cagr, 1) : null,
    ...(mode === "linear" ? { slope_per_year: roundNum(slope, 4) } : {}),
    hurdle_id_pct: hurdleID,
    hurdle_met: cagr !== null ? cagr >= hurdleID : null,
    r2: roundNum(r2, 2),
    ann_vol_pct: annVol !== null ? roundNum(annVol, 1) : null,
    fair_value: roundPrice(fvNow),
    bands: {
      [`minus_${sd3}sd`]: roundPrice(calcVal(tLast, -sd3 * stdDev)),
      [`minus_${sd2}sd`]: roundPrice(calcVal(tLast, -sd2 * stdDev)),
      [`minus_${sd1}sd`]: roundPrice(calcVal(tLast, -sd1 * stdDev)),
      [`plus_${sd1}sd`]: roundPrice(calcVal(tLast, sd1 * stdDev)),
      [`plus_${sd2}sd`]: roundPrice(calcVal(tLast, sd2 * stdDev)),
      [`plus_${sd3}sd`]: roundPrice(calcVal(tLast, sd3 * stdDev)),
    },
    ...(projMonths > 0
      ? {
          projection: {
            months: projMonths,
            date: isoDate(tProj),
            fair_value: roundPrice(fvProj),
          },
        }
      : {}),
    recent_signals: signals.slice(-5),
  };
}

async function analyzeOne(rawSymbol, args = {}, env, { maxDailyPages = 4 } = {}) {
  const tf = normalizeTimeframe(args.timeframe);
  const startMs = parseDateMs(args.start_date, false);
  const endMs = parseDateMs(args.end_date, true);
  const closedOnly = args.closed_only === true;
  const spec = resolveSymbolSpec(rawSymbol, args.source || "auto");
  const mode = args.mode
    ? args.mode === "linear"
      ? "linear"
      : "log"
    : spec.recommendLinear
      ? "linear"
      : "log";

  const fetched = await fetchSymbolBars(spec, tf, {
    startMs,
    endMs,
    closedOnly,
    maxDailyPages,
    env,
  });

  const stats = computeRpLogReg(fetched.bars, {
    timeframe: tf,
    mode,
    isCrypto: spec.isCrypto,
    sd1: args.sd1,
    sd2: args.sd2,
    sd3: args.sd3,
    projMonths: args.proj_months,
    hurdleID: args.hurdle_id,
    startMs,
    endMs,
  });

  const warnings = [];
  if (stats.bars_skipped_nonpositive > 0 && mode === "log") {
    warnings.push(
      `${stats.bars_skipped_nonpositive} bar bernilai <= 0 dilewati pada mode log; pakai mode="linear" untuk seri spread.`
    );
  }
  if (spec.recommendLinear && mode === "log") {
    warnings.push('Seri ini dapat bernilai negatif/nol; disarankan mode="linear".');
  }

  return {
    symbol: spec.key,
    label: spec.label,
    source_used: fetched.source_used,
    cached: fetched.cached,
    ...stats,
    ...(warnings.length > 0 ? { warnings } : {}),
  };
}

function toCompactRow(res) {
  return {
    symbol: res.symbol,
    source: res.source_used,
    mode: res.mode,
    start: res.start_used,
    last_price: res.last_price,
    z_score: res.z_score,
    zone: res.zone,
    vs_fv_pct: res.vs_fair_value_pct,
    cagr_pct: res.cagr_pct,
    hurdle_met: res.hurdle_met,
    r2: res.r2,
    ann_vol_pct: res.ann_vol_pct,
    fair_value: res.fair_value,
    bars: res.bars_count,
  };
}

async function runBatch(symbolList, args, env) {
  const tf = normalizeTimeframe(args.timeframe);
  const capped = symbolList.slice(0, 10);
  // Batasi halaman harian pada batch besar agar tetap aman di limit 50 subrequest Workers gratis
  const maxDailyPages = capped.length > 5 && tf === "1d" ? 2 : 4;

  const settled = await Promise.allSettled(
    capped.map((sym) => analyzeOne(sym, args, env, { maxDailyPages }))
  );

  const results = [];
  const errors = [];
  settled.forEach((s, idx) => {
    if (s.status === "fulfilled") {
      results.push(toCompactRow(s.value));
    } else {
      errors.push({ symbol: capped[idx], error: s.reason?.message || String(s.reason) });
    }
  });

  results.sort((a, b) => (a.z_score ?? 999) - (b.z_score ?? 999));

  return {
    timeframe: tf,
    generated_at: new Date().toISOString(),
    count: results.length,
    results,
    ...(errors.length > 0 ? { errors } : {}),
  };
}

async function callTool(name, args = {}, env) {
  switch (name) {
    case "logreg_presets_list":
      return {
        version: "1.0.1",
        cache_ttl_sec: Math.round(CACHE_TTL_MS / 1000),
        fred_api_key_configured: Boolean(env?.FRED_API_KEY),
        pine_defaults: {
          timeframe: "1w",
          sd1: 1.0,
          sd2: 1.5,
          sd3: 2.0,
          proj_months: 12,
          hurdle_id_pct: 14.0,
          stdev_type: "population (biased=true, matches Pine ta.stdev default)",
          ms_per_year: MS_PER_YEAR,
        },
        watchlists: {
          crypto: DEFAULT_CRYPTO_WATCHLIST,
          macro: DEFAULT_MACRO_WATCHLIST,
        },
        aliases: Object.entries(SYMBOL_ALIASES).map(([k, v]) => ({
          symbol: k,
          label: v.label,
          is_crypto: v.isCrypto,
          recommend_linear: Boolean(v.recommendLinear),
          providers: v.providers.map((p) => `${p.type}:${p.symbol}`),
        })),
      };

    case "logreg_analyze":
      return await analyzeOne(args.symbol, args, env);

    case "logreg_batch": {
      const raw = String(args.symbols || DEFAULT_CRYPTO_WATCHLIST.join(","));
      const list = raw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (list.length === 0) throw new Error("Daftar 'symbols' kosong.");
      return await runBatch(list, args, env);
    }

    case "logreg_watchlist_macro_crypto": {
      const group = ["crypto", "macro", "all"].includes(args.group) ? args.group : "crypto";
      const tf = normalizeTimeframe(args.timeframe);
      if (group === "crypto") {
        return { group, ...(await runBatch(DEFAULT_CRYPTO_WATCHLIST, { ...args, timeframe: tf }, env)) };
      }
      if (group === "macro") {
        return { group, ...(await runBatch(DEFAULT_MACRO_WATCHLIST, { ...args, timeframe: tf }, env)) };
      }
      const [cryptoRes, macroRes] = await Promise.all([
        runBatch(DEFAULT_CRYPTO_WATCHLIST, { ...args, timeframe: tf }, env),
        runBatch(DEFAULT_MACRO_WATCHLIST, { ...args, timeframe: tf }, env),
      ]);
      return {
        group: "all",
        timeframe: tf,
        generated_at: new Date().toISOString(),
        crypto: cryptoRes,
        macro: macroRes,
      };
    }

    case "logreg_custom_series": {
      const pts = Array.isArray(args.points) ? args.points : [];
      const bars = [];
      for (const p of pts) {
        const t = parseDateMs(p?.t, false);
        const c = Number(p?.v);
        if (t !== null && Number.isFinite(c)) bars.push({ t, c });
      }
      const tf = normalizeTimeframe(args.timeframe);
      const stats = computeRpLogReg(bars, {
        timeframe: tf,
        mode: args.mode === "linear" ? "linear" : "log",
        isCrypto: args.is_crypto !== false,
        sd1: args.sd1,
        sd2: args.sd2,
        sd3: args.sd3,
        projMonths: args.proj_months,
        hurdleID: args.hurdle_id,
        startMs: parseDateMs(args.start_date, false),
        endMs: parseDateMs(args.end_date, true),
      });
      return {
        symbol: String(args.symbol || "CUSTOM"),
        source_used: "custom_points",
        ...stats,
      };
    }

    default:
      throw new Error(`Tool '${name}' tidak dikenal`);
  }
}

async function handleMessage(msg, env) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
    return {
      jsonrpc: "2.0",
      id: msg && "id" in msg ? msg.id : null,
      error: { code: -32600, message: "Invalid Request" },
    };
  }
  if (!("id" in msg)) return null;

  switch (msg.method) {
    case "initialize":
      return {
        jsonrpc: "2.0",
        id: msg.id,
        result: {
          protocolVersion: msg.params?.protocolVersion || "2025-03-26",
          capabilities: { tools: {} },
          serverInfo: { name: "logreg-mcp", version: "1.0.1" },
        },
      };
    case "ping":
      return { jsonrpc: "2.0", id: msg.id, result: {} };
    case "tools/list":
      return { jsonrpc: "2.0", id: msg.id, result: { tools: TOOLS } };
    case "tools/call":
      try {
        const result = await callTool(msg.params?.name, msg.params?.arguments, env);
        return {
          jsonrpc: "2.0",
          id: msg.id,
          result: { content: [{ type: "text", text: JSON.stringify(result) }] },
        };
      } catch (err) {
        return {
          jsonrpc: "2.0",
          id: msg.id,
          result: {
            content: [{ type: "text", text: `Error: ${err.message}` }],
            isError: true,
          },
        };
      }
    default:
      return {
        jsonrpc: "2.0",
        id: msg.id,
        error: { code: -32601, message: `Method not found: ${msg.method}` },
      };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, "") || "/";

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (path === "/" && request.method === "GET") {
      return jsonResponse({
        status: "ok",
        server: "logreg-mcp",
        version: "1.0.1",
        mcp_endpoint: "/mcp",
        api_key_required: false,
        fred_api_key_configured: Boolean(env?.FRED_API_KEY),
        tools_count: TOOLS.length,
        tools: TOOLS.map((t) => t.name),
      });
    }

    if (path === "/mcp") {
      if (request.method === "GET") {
        return jsonResponse({ error: "Use POST for MCP Streamable HTTP" }, 405, {
          Allow: "POST, DELETE, OPTIONS",
        });
      }
      if (request.method === "DELETE") {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }
      if (request.method === "POST") {
        let payload;
        try {
          payload = await request.json();
        } catch {
          return jsonResponse(
            { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } },
            400
          );
        }

        if (Array.isArray(payload)) {
          if (payload.length === 0) {
            return jsonResponse(
              { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Invalid Request" } },
              400
            );
          }
          const responses = [];
          for (const item of payload) {
            const out = await handleMessage(item, env);
            if (out !== null) responses.push(out);
          }
          if (responses.length === 0) return new Response(null, { status: 202, headers: CORS_HEADERS });
          return jsonResponse(responses);
        }

        const out = await handleMessage(payload, env);
        if (out === null) return new Response(null, { status: 202, headers: CORS_HEADERS });
        return jsonResponse(out);
      }
    }

    return jsonResponse({ error: "Not found" }, 404);
  },
};
