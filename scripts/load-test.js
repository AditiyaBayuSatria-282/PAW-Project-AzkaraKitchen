const { spawn } = require('child_process');
const path = require('path');

const TEST_PORT = '5175';
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const TOTAL_REQUESTS = 100;
const CONCURRENCY = 10;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const percentile = (sorted, p) => sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)].toFixed(2);

const waitForServer = async () => {
    for (let i = 0; i < 25; i++) {
        try {
            const res = await fetch(`${BASE_URL}/health`);
            if (res.ok) return;
        } catch (_) {}
        await sleep(200);
    }
    throw new Error('Server uji beban tidak merespons');
};

(async () => {
    const serverProc = spawn(process.execPath, [path.join(__dirname, '..', 'app.js')], {
        env: { ...process.env, PORT: TEST_PORT, TELEGRAM_BOT_TOKEN: '' },
        stdio: 'ignore'
    });

    try {
        await waitForServer();
        const endpoints = ['/health', '/api/produk', '/'];
        const latencies = [];
        let unexpectedStatus = 0;

        const startAll = Date.now();
        for (let b = 0; b < TOTAL_REQUESTS / CONCURRENCY; b++) {
            const batch = Array.from({ length: CONCURRENCY }, async (_, idx) => {
                const target = endpoints[(b * CONCURRENCY + idx) % endpoints.length];
                const t0 = performance.now();
                const res = await fetch(`${BASE_URL}${target}`);
                const dt = performance.now() - t0;
                latencies.push(dt);
                if (res.status !== 200) unexpectedStatus += 1;
            });
            await Promise.all(batch);
        }
        const elapsedSec = (Date.now() - startAll) / 1000;

        const sorted = [...latencies].sort((a, b) => a - b);
        const serverMetrics = await (await fetch(`${BASE_URL}/api/metrics`)).json();

        console.log('=== HASIL UJI BEBAN (100 REQUEST, KONKURENSI 10) ===');
        console.log(`Total Request      : ${TOTAL_REQUESTS}`);
        console.log(`Status Tak Sesuai  : ${unexpectedStatus}`);
        console.log(`Throughput (RPS)   : ${(TOTAL_REQUESTS / elapsedSec).toFixed(2)} req/detik`);
        console.log(`Client Latency p50 : ${percentile(sorted, 50)} ms`);
        console.log(`Client Latency p95 : ${percentile(sorted, 95)} ms (Target < 200 ms)`);
        console.log(`Client Latency p99 : ${percentile(sorted, 99)} ms`);
        console.log(`Client Latency Max : ${sorted[sorted.length - 1].toFixed(2)} ms`);
        console.log('\n=== METRICS DARI SISI SERVER (/api/metrics) ===');
        console.log(JSON.stringify(serverMetrics.metrics, null, 2));
    } finally {
        serverProc.kill('SIGTERM');
    }
})();