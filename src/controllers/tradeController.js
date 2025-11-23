// controllers/tradeController.js
import { placeTrade } from "../service/derivWs.js";

export async function placeTradeHandler(req, res) {
  try {
    const { symbol, amount, direction, duration } = req.body;
    const result = await placeTrade({ symbol, amount, direction, duration });
    res.json(result);
  } catch (e) {
    console.error("Place trade error:", e.message || e);
    res.status(500).json({ error: e.message || "Trade failed" });
  }
}

export function closeTradeHandler(req, res) {
  // Deriv uses contract sell/close calls — implement per their API if available.
  res.status(501).json({ message: "Close trade: implement specific Deriv contract close request." });
}

export async function copyTradeHandler(req, res) {
  try {
    const { market, type } = req.body;
    const direction = type === "Buy" ? "buy" : "sell";
    const placed = await placeTrade({ symbol: market, amount: 10, direction, duration: 1 });
    res.json(placed);
  } catch (e) {
    res.status(500).json({ error: e.message || "Copy trade failed" });
  }
}
