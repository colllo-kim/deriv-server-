// routes/trade.js
import express from "express";
import { placeTradeHandler, closeTradeHandler, copyTradeHandler } from "../controllers/tradeController.js";
const router = express.Router();

router.post("/", placeTradeHandler);
router.post("/close", closeTradeHandler);
router.post("/copy", copyTradeHandler);

export default router;
