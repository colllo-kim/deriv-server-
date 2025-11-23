
import  fetch  from "node-fetch"
import "dotenv/config"
const KEEP_ALIVE_URL = process.env.KEEP_SERVER_ALIVE_URL // Replace with your deployed URL
const KEEP_ALIVE_INTERVAL = 14 * 60 * 1000; // 14 minutes

function startKeepAlive() {
    function pingServer() {
        fetch(KEEP_ALIVE_URL)
            .then(res => console.log(`[Keep-Alive] Pinged server, status: ${res.status}`))
            .catch(err => console.error('[Keep-Alive] Error pinging server:', err));
    }

    // Ping immediately on start
    pingServer();

    // Schedule repeated pings every 14 minutes
    setInterval(pingServer, KEEP_ALIVE_INTERVAL);
}

export default startKeepAlive;
