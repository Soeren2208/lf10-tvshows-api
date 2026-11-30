// Startet den Mini-Server: node server.mjs [--port=3000] [--delay=0] [--failure-rate=0]
import { parseArgs } from 'node:util';
import { createApp } from './app.mjs';

const { values } = parseArgs({
  options: {
    port: { type: 'string', default: '3000' },
    delay: { type: 'string', default: '0' },
    'failure-rate': { type: 'string', default: '0' },
  },
});

const port = Number(values.port);
const delay = Number(values.delay);
const failureRate = Number(values['failure-rate']);
if (![port, delay, failureRate].every(Number.isFinite) || failureRate < 0 || failureRate > 1) {
  console.error('Ungültige Angabe. Beispiel: node server.mjs --port=3000 --delay=1500 --failure-rate=0.4');
  process.exit(1);
}

const server = createApp({ delay, failureRate });

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${port} ist belegt. Läuft der Server schon in einem anderen Terminal? Beende ihn dort mit Strg + C.`);
  } else {
    console.error(error.message);
  }
  process.exit(1);
});

// Nur vom eigenen Rechner erreichbar: Das vermeidet die Firewall-Abfrage und lässt keine fremden Zugriffe zu.
server.listen(port, '127.0.0.1', () => {
  console.log(`TV-Serien-Server läuft auf http://localhost:${port}/api/shows`);
  if (delay > 0) console.log(`  Jede Antwort wird um ${delay} ms verzögert.`);
  if (failureRate > 0) console.log(`  Etwa ${Math.round(failureRate * 100)} % der Anfragen scheitern mit 503.`);
  console.log('Beenden mit Strg + C.');
});
