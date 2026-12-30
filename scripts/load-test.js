const { spawn } = require('child_process');
const path = require('path');

const TEST_PORT = '5175';
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`; const TOTAL_REQUESTS = 200; const CONCURRENCY = 20; const ENDPOINTS = ['/health', '/', '/api/produk'];  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const percentile = (sorted, p) => sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)].toFixed(2);  const waitForServer = async () => { for (let i = 0; i < 25; i++) { try { const res = await fetch(`${BASE_URL}/health`);
            if (res.ok) return;
        } catch (_) {}
        await sleep(200);
    }
    throw new Error('Server uji beban tidak merespons');
};

const runEndpointBenchmark = async (endpoint) => {
    const latencies = [];
    const statusCounts = {};

    const startAll = performance.now();
    for (let b = 0; b < TOTAL_REQUESTS / CONCURRENCY; b++) {
        const batch = Array.from({ length: CONCURRENCY }, async () => {
            const t0 = performance.now();
            try {
                const res = await fetch(`${BASE_URL}${endpoint}`);
                const dt = performance.now() - t0;
                latencies.push(dt);
                statusCounts[res.status] = (statusCounts[res.status] || 0) + 1;
            } catch (_) {
                statusCounts['ERR'] = (statusCounts['ERR'] || 0) + 1;
            }
        });
        await Promise.all(batch);
    }
    const elapsedSec = (performance.now() - startAll) / 1000;
    const sorted = [...latencies].sort((a, b) => a - b);

    const statusSummary = Object.entries(statusCounts)
        .map(([code, count]) => `${code}:${count}`)
        .join(', ');

    return {
        Endpoint: endpoint,
        p50: `${percentile(sorted, 50)} ms`, p95: `${percentile(sorted, 95)} ms`,
        p99: `${percentile(sorted, 99)} ms`, RPS: `${(TOTAL_REQUESTS / elapsedSec).toFixed(2)} req/s`,
        'HTTP Status': statusSummary
    };
};

(async () => {
    const serverProc = spawn(process.execPath, [path.join(__dirname, '..', 'app.js')], {
        env: { ...process.env, PORT: TEST_PORT, TELEGRAM_BOT_TOKEN: '' },
        stdio: 'ignore'
    });

    try {
        await waitForServer();
        console.log(`=== KONFIGURASI LOAD TESTING ===`);
        console.log(`Target         : http://localhost:5173 (isolated test port ${TEST_PORT})`);
        console.log(`Jumlah Request : ${TOTAL_REQUESTS} per endpoint`);
        console.log(`Concurrency    : ${CONCURRENCY}`);
        console.log(`Endpoint       : ${ENDPOINTS.join(', ')}\n`);  const tableRows = []; for (const ep of ENDPOINTS) { tableRows.push(await runEndpointBenchmark(ep)); }  console.log('=== TABEL HASIL LOAD TESTING ==='); console.table(tableRows);  const serverMetrics = await (await fetch(`${BASE_URL}/api/metrics`)).json();
        console.log('=== RINGKASAN METRICS SERVER (/api/metrics) ===');
        console.log(JSON.stringify(serverMetrics.metrics, null, 2));
    } finally {
        serverProc.kill('SIGTERM');
    }
})();