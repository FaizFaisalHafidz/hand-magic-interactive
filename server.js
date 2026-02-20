import * as http from 'http';
import { exec } from 'child_process';

const PORT = 3001;

// Function to simulate key press on macOS using AppleScript
// Key code 126 is Up Arrow, 125 is Down Arrow
const pressKey = (keyCode) => {
    exec(`osascript -e 'tell application "System Events" to key code ${keyCode}'`, (error) => {
        if (error) {
            console.error(`Error executing AppleScript: ${error}`);
        } else {
            console.log(`Successfully pressed key code: ${keyCode}`);
        }
    });
};

const server = http.createServer((req, res) => {
    // Add CORS headers so our React app can hit this local server
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    if (req.url === '/scroll-down') {
        console.log('Received command: SCROLL DOWN (Next TikTok)');
        pressKey(125); // Down arrow
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('Scrolled down');
    } else if (req.url === '/scroll-up') {
        console.log('Received command: SCROLL UP (Previous TikTok)');
        pressKey(126); // Up arrow
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('Scrolled up');
    } else {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Not Found');
    }
});

server.listen(PORT, () => {
    console.log(`✅ Hand Magic OS Control Server running on http://localhost:${PORT}`);
    console.log(`Listening for swipe commands to control other apps (like TikTok on Chrome)...`);
});
