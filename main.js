// Entry point: inizializza il database e avvia il server Express.

const path = require('path');
const express = require('express');
const db = require('./server/db/db');

const movimentiRoutes = require('./server/routes/movimenti.routes');
const referenceRoutes = require('./server/routes/reference.routes');
const statsRoutes = require('./server/routes/stats.routes');
const abbonamentiRoutes = require('./server/routes/abbonamenti.routes');

const PORT = process.env.PORT || 3000;

async function main() {
  await db.init();

  const app = express();
  app.use(express.json());

  app.use('/api/movimenti', movimentiRoutes);
  app.use('/api/stats', statsRoutes);
  app.use('/api/abbonamenti', abbonamentiRoutes);
  app.use('/api', referenceRoutes);

  // Librerie frontend servite direttamente da node_modules (non versionate).
  app.use('/vendor', express.static(path.join(__dirname, 'node_modules', 'chart.js', 'dist')));
  app.use(express.static(path.join(__dirname, 'public')));

  // Gestore errori generico: evita che un'eccezione non gestita in una route
  // faccia crashare il server e restituisce sempre JSON alle chiamate API.
  app.use((err, _req, res, _next) => {
    console.error(err);
    res.status(500).json({ errors: ['Errore interno del server.'] });
  });

  app.listen(PORT, () => {
    console.log(`Lapos in ascolto su http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error('Avvio del server fallito:', err);
  process.exit(1);
});
