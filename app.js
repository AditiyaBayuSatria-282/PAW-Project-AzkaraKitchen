require('dotenv').config();
const telegramService = require('./services/telegram.service');
const express = require('express');
const path = require('path');
const { observabilityMiddleware } = require('./middlewares/observability');

const opsRoutes = require('./routes/opsRoutes');
const apiRoutes = require('./routes/apiRoutes');
const chatRoutes = require('./routes/chat.routes');
const webRoutes = require('./routes/webRoutes');

const app = express();
const PORT = process.env.PORT || 5173;

// Security Headers & Content Security Policy (CSP)
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:;"
    );
    next();
});

// Setup EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware
app.use(observabilityMiddleware);
app.use(express.static('public'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/', opsRoutes);
app.use('/api', apiRoutes);
app.use('/api', chatRoutes);
app.use('/', webRoutes);

// Jalankan Server & Graceful Shutdown hanya jika dijalankan langsung
if (require.main === module) {
    telegramService.initBot();
    const server = app.listen(PORT, () => {
        console.log(`Azkara Kitchen Server running on http://localhost:${PORT}`);
    });

    const gracefulShutdown = (signal) => {
        console.log(JSON.stringify({ timestamp: new Date().toISOString(), level: 'info', event: 'SHUTDOWN_START', signal }));
        telegramService.stopBot();
        server.close(() => {
            console.log(JSON.stringify({ timestamp: new Date().toISOString(), level: 'info', event: 'SHUTDOWN_COMPLETE' }));
            process.exit(0);
        });
        setTimeout(() => process.exit(1), 5000).unref();
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
}

module.exports = app;   