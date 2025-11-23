// routes/deriv.js
import express from "express";
import { getDashboard, getAccount } from "../controllers/derivController.js";
const router = express.Router();

router.get("/dashboard", getDashboard);
router.get("/account", getAccount);

export default router;
