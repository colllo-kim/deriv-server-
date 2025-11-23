// controllers/derivController.js
import { getDashboardData } from "../service/derivWs.js";

export function getDashboard(req, res) {
  res.json(getDashboardData());
}

export function getAccount(req, res) {
  const token = req.session?.deriv_token;
  res.json({ authenticated: !!token, hasToken: !!token });
}
