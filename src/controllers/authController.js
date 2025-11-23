// controllers/authController.js
import axios from "axios";
import querystring from "querystring";
import dotenv from "dotenv";
import { setAuthToken } from "../service/derivWs.js";

dotenv.config();

// Redirect the user to Deriv OAuth authorize URL
export function redirectToProvider(req, res) {
  const authorizeUrl = process.env.DERIV_OAUTH_AUTHORIZE_URL;
  const params = new URLSearchParams({
    response_type: "code",
    client_id: process.env.OAUTH_CLIENT_ID,
    redirect_uri: process.env.OAUTH_REDIRECT_URI,
    scope: "read write",
    state: "demo_state"
  }).toString();

  res.redirect(`${authorizeUrl}?${params}`);
}

// OAuth callback: exchange code for token and store in session (demo)
export async function handleCallback(req, res) {
  const { code } = req.query;
  if (!code) return res.status(400).send("Missing authorization code");

  try {
    const tokenRes = await axios.post(process.env.DERIV_OAUTH_TOKEN_URL,
      querystring.stringify({
        grant_type: "authorization_code",
        client_id: process.env.OAUTH_CLIENT_ID,
        client_secret: process.env.OAUTH_CLIENT_SECRET,
        redirect_uri: process.env.OAUTH_REDIRECT_URI,
        code
      }),
      { headers: { "Content-Type": "application/x-www-form-urlencoded" } }
    );

    const token = tokenRes.data.access_token;
    if (!token) return res.status(500).send("No access token returned");

    // Save in session (demo) and tell the WS service to authorize
    req.session.deriv_token = token;
    setAuthToken(token);

    // redirect to frontend
    res.redirect("/");
  } catch (e) {
    console.error("OAuth token exchange error:", e.response?.data || e.message);
    res.status(500).send("OAuth exchange failed");
  }
}
