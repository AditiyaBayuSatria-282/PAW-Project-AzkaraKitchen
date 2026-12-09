require('dotenv').config();
const express = require('express');
const path = require('path');
const logger = require('./middlewares/logger');

const apiRoutes = require('./routes/apiRoutes');
const chatRoutes = require('./routes/chat.routes');
const webRoutes = require('./routes/webRoutes');

const app = express();
const PORT = 5173;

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
app.use(logger);
app.use(express.static('public'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api', apiRoutes);
app.use('/api', chatRoutes);
app.use('/', webRoutes);

// Jalankan Server hanya jika dijalankan langsung
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Azkara Kitchen Server running on http://localhost:${PORT}`);
    });
}

module.exports = app;