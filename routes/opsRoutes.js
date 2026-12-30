const express = require('express');
const router = express.Router();
const productModel = require('../models/productModel');
const geminiConfig = require('../config/gemini');
const telegramConfig = require('../config/telegram');
const { getMetricsSnapshot } = require('../middlewares/observability');

// Liveness check: tidak menyentuh database
router.get('/health', (req, res) => {
    res.status(200).json({
        status: 'ok',
        service: 'azkara-kitchen',
        uptimeSeconds: Number(process.uptime().toFixed(2)),
        timestamp: new Date().toISOString()
    });
});

// Readiness check: validasi konfigurasi & koneksi PostgreSQL
router.get('/ready', async (req, res) => {
    const checks = {
        geminiConfigured: Boolean(geminiConfig.apiKey),
        telegramConfigured: Boolean(telegramConfig.token && telegramConfig.adminChatId),
        database: 'down'
    };

    try {
        await productModel.getAllProducts();
        checks.database = 'up';
    } catch (error) {
        return res.status(503).json({
            status: 'not_ready',
            reason: 'Database PostgreSQL belum siap',
            checks
        });
    }

    if (!checks.geminiConfigured) {
        return res.status(503).json({
            status: 'not_ready',
            reason: 'GEMINI_API_KEY belum diatur',
            checks
        });
    }

    res.status(200).json({
        status: 'ready',
        checks,
        timestamp: new Date().toISOString()
    });
});

// Monitoring metrics endpoint
router.get('/api/metrics', (req, res) => {
    res.status(200).json({
        status: 'ok',
        metrics: getMetricsSnapshot()
    });
});

module.exports = router;