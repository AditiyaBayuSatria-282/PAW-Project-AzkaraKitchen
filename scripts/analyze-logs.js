const fs = require('fs');
const { LOG_FILE } = require('../middlewares/observability');

if (!fs.existsSync(LOG_FILE)) {
    console.log('Belum ada file log di logs/app.jsonl. Jalankan npm run test:e2e terlebih dahulu.');
    process.exit(0);
}

const lines = fs.readFileSync(LOG_FILE, 'utf8').trim().split('\n').filter(Boolean);
const entries = lines.map((l) => JSON.parse(l));

const byStatus = {};
const byRoute = {};
const error5xxList = [];

for (const e of entries) {
    byStatus[e.status] = (byStatus[e.status] || 0) + 1;
    const key = `${e.method} ${e.path}`;
    if (!byRoute[key]) byRoute[key] = { count: 0, maxMs: 0, sumMs: 0 };
    byRoute[key].count += 1;
    byRoute[key].sumMs += e.durationMs;
    if (e.durationMs > byRoute[key].maxMs) byRoute[key].maxMs = e.durationMs;

    if (e.status >= 500) {
        error5xxList.push({ requestId: e.requestId, path: key, status: e.status, timestamp: e.timestamp });
    }
}

const slowRoutes = Object.entries(byRoute)
    .map(([route, s]) => ({ route, count: s.count, avgMs: Number((s.sumMs / s.count).toFixed(2)), maxMs: s.maxMs }))
    .sort((a, b) => b.avgMs - a.avgMs)
    .slice(0, 5);

console.log('=== ANALISIS LOG TERSTRUKTUR (logs/app.jsonl) ===');
console.log('Total Log Entri        :', entries.length);
console.log('Distribusi Status HTTP :', byStatus);
console.log('Jumlah Galat 5xx       :', error5xxList.length);
if (error5xxList.length) console.log('Detail 5xx + RequestId :', error5xxList);
console.log('Top Rute Terlambat     :', slowRoutes);