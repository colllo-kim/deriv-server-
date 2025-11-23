// routes/auth.js
import express from "express";
import { redirectToProvider, handleCallback } from "../controllers/authController.js";
const router = express.Router();

router.get("/deriv", redirectToProvider); // redirect to provider
router.get("/callback", handleCallback);  // oauth callback

export default router;
