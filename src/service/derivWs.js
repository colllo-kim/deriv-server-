// services/derivWs.js
import WebSocket from "ws";
import dotenv from "dotenv";

dotenv.config();

// dashboard state that other modules read
export let dashboardData = {
  performance: [],
  marketWatch: [],
  recentTrades: [],
  stats: [],
  risk: { dailyLoss: 35, positionSize: 58, leverage: 42, riskScore: 7.2 }
};

let totalBalance = 12500; // will be replaced by real balance after auth
let trades = [];

let ws = null;
let latestAuthToken = null; // demo: store token in memory

export function getDashboardData() {
  return dashboardData;
}

// set token (called from OAuth callback)
export function setAuthToken(token) {
  latestAuthToken = token;
  if (ws && ws.readyState === WebSocket.OPEN) {
    // authorize immediately when possible
    ws.send(JSON.stringify({ authorize: token }));
  }
}

// start persistent WS connection
export async function startDerivWs() {
  if (!process.env.DERIV_WS_URL) {
    console.warn("DERIV_WS_URL not set in .env. Websocket won't start.");
    return;
  }

  ws = new WebSocket(process.env.DERIV_WS_URL);

  ws.on("open", () => {
    console.log("Deriv WS connected");
    // If we already have a token (user logged in), send authorization
    if (latestAuthToken) {
      ws.send(JSON.stringify({ authorize: latestAuthToken }));
    }
    // subscribe to public ticks for R_100 as example
    ws.send(JSON.stringify({ ticks: "R_100", subscribe: 1 }));
  });

  ws.on("message", (raw) => {
    try {
      const msg = JSON.parse(raw);

      // public tick handler
      if (msg.msg_type === "tick") {
        const tick = msg.tick;
        dashboardData.performance.push({ date: new Date().toLocaleTimeString(), profit: tick.quote });
        if (dashboardData.performance.length > 20) dashboardData.performance.shift();

        const trend = tick.ask > tick.bid ? "up" : "down";
        const change = (tick.ask - tick.bid).toFixed(2);
        const idx = dashboardData.marketWatch.findIndex(m => m.symbol === "R_100");
        const item = { symbol: "R_100", price: tick.quote.toFixed(2), change, trend };
        if (idx >= 0) dashboardData.marketWatch[idx] = item;
        else dashboardData.marketWatch.push(item);
      }

      // authorized response
      if (msg.msg_type === "authorize") {
        console.log("Authorized:", msg.authorize?.loginid);
        // after authorize, subscribe to balance, transactions, portfolio
        ws.send(JSON.stringify({ balance: 1, subscribe: 1 }));
        ws.send(JSON.stringify({ transaction: 1, subscribe: 1 }));
        ws.send(JSON.stringify({ portfolio: 1, subscribe: 1 }));
      }

      // balance updates
      if (msg.msg_type === "balance") {
        totalBalance = parseFloat(msg.balance.balance) || totalBalance;
      }

      // transactions (deposits/withdrawals/trades)
      if (msg.msg_type === "transaction") {
        const tx = msg.transaction;
        const trade = {
          id: tx.transaction_id || (trades.length + 1),
          market: tx.symbol || tx.instrument || "-",
          type: tx.action || "-",
          profit: parseFloat(tx.amount || 0),
          result: parseFloat(tx.amount || 0) > 0 ? "Win" : "Loss",
          time: tx.time ? new Date(tx.time * 1000).toLocaleTimeString() : new Date().toLocaleTimeString()
        };
        trades.unshift(trade);
        if (trades.length > 200) trades.pop();
        dashboardData.recentTrades = trades.slice(0, 5);
      }

      // portfolio => active positions
      if (msg.msg_type === "portfolio") {
        dashboardData.activePositions = msg.portfolio.contracts || [];
      }

      // recompute simple stats
      const wins = trades.filter(t => t.result === "Win").length;
      const totalTrades = trades.length || 1;
      const todaysPL = trades.reduce((s, t) => s + (t.profit || 0), 0);

      dashboardData.stats = [
        { title: "Total Balance", figure: `$${(totalBalance + todaysPL).toFixed(2)}`, description: `${((todaysPL / Math.max(totalBalance,1)) * 100).toFixed(2)}% this week` },
        { title: "Today's P/L", figure: `${todaysPL >= 0 ? "+" : ""}$${todaysPL.toFixed(2)}`, description: `${((todaysPL / Math.max(totalBalance,1)) * 100).toFixed(2)}% gain` },
        { title: "Win Rate", figure: `${((wins / totalTrades) * 100).toFixed(1)}%`, description: `${wins}/${totalTrades} trades` },
        { title: "Active Positions", figure: `${dashboardData.recentTrades.length}`, description: `Total exposure: $${dashboardData.recentTrades.reduce((s, t) => s + (t.profit||0), 0).toFixed(2)}` }
      ];

    } catch (e) {
      console.error("WS parse error:", e);
    }
  });

  ws.on("close", () => {
    console.log("WS closed — reconnecting in 3s");
    setTimeout(startDerivWs, 3000);
  });

  ws.on("error", (err) => console.error("WS error:", err));
}

// helper to send message and wait for matching response
export function sendWsAndWait(request, matchMsgType = null, timeout = 10000) {
  return new Promise((resolve, reject) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return reject(new Error("WebSocket not open"));

    const id = Math.random().toString(36).slice(2, 9);
    const payload = { ...request, passthrough: { requestId: id } };

    const listener = (raw) => {
      try {
        const msg = JSON.parse(raw);
        if (msg.passthrough && msg.passthrough.requestId === id) {
          ws.removeListener("message", listener);
          return resolve(msg);
        }
        if (matchMsgType && msg.msg_type === matchMsgType) {
          ws.removeListener("message", listener);
          return resolve(msg);
        }
      } catch (e) { /* ignore parse errors */ }
    };

    ws.on("message", listener);
    ws.send(JSON.stringify(payload));

    setTimeout(() => {
      ws.removeListener("message", listener);
      reject(new Error("WS request timeout"));
    }, timeout);
  });
}

// place a real trade via WS (note: parameter names may require adjustment per Deriv API)
export async function placeTrade({ symbol, amount, direction, duration }) {
  // map direction to contract_type (example)
  const contract_type = direction === "buy" ? "CALL" : "PUT";
  const req = {
    buy: 1,
    price: amount,
    parameters: {
      amount,
      basis: "stake",
      contract_type,
      currency: "USD",
      duration,
      duration_unit: "t",
      symbol
    }
  };

  const res = await sendWsAndWait(req, "buy");
  return res.buy || res;
}
