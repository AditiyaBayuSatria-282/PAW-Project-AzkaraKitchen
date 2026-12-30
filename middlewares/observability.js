const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, '..', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'app.jsonl');

const metricsStore = {
    startedAt: new Date().toISOString(),
    totalRequests: 0,
    statusClasses: { '2xx': 0, '3xx': 0, '4xx': 0, '5xx': 0 },
    latencies: [],
    routes: {}
};

const percentile = (sortedArr, p) => {
    if (!sortedArr.length) return 0;
    const idx = Math.ceil((p / 100) * sortedArr.length) - 1;
    return Number(sortedArr[Math.max(0, idx)].toFixed(2));
};

const appendJsonLog = (entry) => {
    if (process.env.NODE_ENV === 'test') return;
    try {
        if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });
        fs.appendFileSync(LOG_FILE, JSON.stringify(entry) + '\n', 'utf8');
    } catch (err) {
        console.error('[LOG WRITE ERROR]:', err.message);
    }
};

const observabilityMiddleware = (req, res, next) => {
    const requestId = req.headers['x-request-id'] || crypto.randomUUID();
    req.requestId = requestId;
    res.setHeader('X-Request-Id', requestId);

    const start = process.hrtime.bigint();

    res.on('finish', () => {
        const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
        const roundedMs = Number(durationMs.toFixed(2));
        const status = res.statusCode;
        const routeKey = `${req.method} ${req.route ? req.baseUrl + req.route.path : req.path}`;

        metricsStore.totalRequests += 1;
        if (status >= 500) metricsStore.statusClasses['5xx'] += 1;
        else if (status >= 400) metricsStore.statusClasses['4xx'] += 1;
        else if (status >= 300) metricsStore.statusClasses['3xx'] += 1;
        else metricsStore.statusClasses['2xx'] += 1;

        metricsStore.latencies.push(roundedMs);
        if (metricsStore.latencies.length > 2000) metricsStore.latencies.shift();

        if (!metricsStore.routes[routeKey]) {
            metricsStore.routes[routeKey] = { count: 0, errors5xx: 0, totalMs: 0, maxMs: 0 };
        }
        const rStat = metricsStore.routes[routeKey];
        rStat.count += 1;
        if (status >= 500) rStat.errors5xx += 1;
        rStat.totalMs += roundedMs;
        if (roundedMs > rStat.maxMs) rStat.maxMs = roundedMs;

        const logEntry = {
            timestamp: new Date().toISOString(),
            level: status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info',
            requestId,
            method: req.method,
            path: req.originalUrl,
            status,
            durationMs: roundedMs
        };

        appendJsonLog(logEntry);
        console.log(JSON.stringify(logEntry));
    });

    next();
};

const getMetricsSnapshot = () => {
    const sorted = [...metricsStore.latencies].sort((a, b) => a - b);
    const mem = process.memoryUsage();
    const routeSummary = {};

    for (const [key, val] of Object.entries(metricsStore.routes)) {
        routeSummary[key] = {
            count: val.count,
            errors5xx: val.errors5xx,
            avgMs: Number((val.totalMs / val.count).toFixed(2)),
            maxMs: val.maxMs
        };
    }

    return {
        startedAt: metricsStore.startedAt,
        uptimeSeconds: Number(process.uptime().toFixed(2)),
        totalRequests: metricsStore.totalRequests,
        statusClasses: metricsStore.statusClasses,
        errors5xx: metricsStore.statusClasses['5xx'],
        latencyMs: {
            p50: percentile(sorted, 50),
            p95: percentile(sorted, 95),
            p99: percentile(sorted, 99),
            max: sorted.length ? sorted[sorted.length - 1] : 0
        },
        memoryMb: {
            rss: Number((mem.rss / 1024 / 1024).toFixed(2)),
            heapUsed: Number((mem.heapUsed / 1024 / 1024).toFixed(2))
        },
        routes: routeSummary
    };
};

module.exports = { observabilityMiddleware, getMetricsSnapshot, LOG_FILE };