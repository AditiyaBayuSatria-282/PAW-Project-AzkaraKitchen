const telegramConfig = require('../config/telegram');
const productModel = require('../models/productModel');
const { formatRupiah } = require('../utils/formatter');

let isPolling = false;
let lastUpdateId = 0;

const isAdmin = (chatId) => {
    if (!telegramConfig.adminChatId) return false;
    return String(chatId) === String(telegramConfig.adminChatId).trim();
};

// Helper pemanggilan Telegram Bot API menggunakan fetch bawaan Node.js
const callTelegramApi = async (method, payload = {}) => {
    const url = `https://api.telegram.org/bot${telegramConfig.token}/${method}`;
    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    const data = await response.json();
    if (!response.ok || !data.ok) {
        throw new Error(data.description || `Telegram API error (${response.status})`);
    }
    return data.result;
};

const sendMessage = async (chatId, text) => {
    return callTelegramApi('sendMessage', {
        chat_id: chatId,
        text,
        parse_mode: 'HTML'
    });
};

/**
 * Mengirim pesan notifikasi ke akun Telegram Admin dengan penanganan error (fault-tolerant).
 * @param {string} text - Isi pesan HTML yang akan dikirim ke admin.
 * @returns {Promise<boolean>} Bernilai true jika terkirim, false jika dilewati atau gagal.
 */
const sendAdminNotification = async (text) => {
    if (process.env.NODE_ENV === 'test') return false;
    if (!telegramConfig.token || !telegramConfig.adminChatId) {
        console.warn('[TELEGRAM] Token atau Chat ID belum diatur, notifikasi dilewati.');
        return false;
    }

    try {
        await sendMessage(telegramConfig.adminChatId, text);
        return true;
    } catch (error) {
        console.error('[TELEGRAM ERROR] Gagal mengirim notifikasi:', error.message);
        return false;
    }
};

/**
 * Memformat dan mengirimkan laporan aktivitas perubahan katalog menu ke Telegram Admin.
 * @param {string} title - Judul aktivitas notifikasi (misal: "MENU BARU DITAMBAHKAN").
 * @param {Object} menuData - Objek data menu (id, nama, kategori, harga).
 * @param {string} statusText - Keterangan status hasil operasi.
 * @returns {Promise<boolean>} Status keberhasilan pengiriman notifikasi.
 */
const notifyMenuActivity = async (title, menuData, statusText) => {
    const waktu = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
    const lines = [
        `<b>${title}</b>`,
        '',
        menuData.id ? `<b>ID Menu:</b> #${menuData.id}` : null,
        menuData.nama ? `<b>Nama Menu:</b> ${menuData.nama}` : null,
        menuData.kategori ? `<b>Kategori:</b> ${menuData.kategori}` : null,
        menuData.harga !== undefined ? `<b>Harga:</b> ${formatRupiah(menuData.harga)}` : null,
        `<b>Waktu:</b> ${waktu} WIB`,
        `<b>Status:</b> ${statusText}`
    ].filter(Boolean);

    return sendAdminNotification(lines.join('\n'));
};

// Handler pesan dan command yang masuk dari Telegram
const handleIncomingMessage = async (msg) => {
    const chatId = msg.chat && msg.chat.id;
    const text = msg.text ? msg.text.trim() : '';
    if (!chatId || !text) return;

    // 1. Command /start
    if (/^\/start(?:@\S+)?$/i.test(text)) {
        const welcome = [
            'Halo! Selamat datang di <b>Azkara Kitchen Admin Bot</b>.',
            '',
            'Perintah yang tersedia:',
            '/start — Menampilkan informasi dan daftar perintah bot',
            '/menu — Melihat seluruh daftar menu & harga dari database (Admin)',
            '/cari &lt;nama&gt; — Mencari menu berdasarkan kata kunci (Admin)',
            '/ringkasan — Melihat ringkasan jumlah menu & kategori (Admin)',
            '',
            `<i>Chat ID Anda:</i> <code>${chatId}</code>`
        ].join('\n');
        await sendMessage(chatId, welcome);
        return;
    }

    // 2. Command /menu (Admin Only)
    if (/^\/menu(?:@\S+)?$/i.test(text)) {
        if (!isAdmin(chatId)) {
            await sendMessage(chatId, 'Akses ditolak. Perintah ini hanya untuk admin Azkara Kitchen.');
            return;
        }

        try {
            const products = await productModel.getAllProducts();
            if (!products.length) {
                await sendMessage(chatId, 'Belum ada menu yang terdaftar di database.');
                return;
            }

            const list = products
                .map((p, i) => `${i + 1}. <b>${p.nama}</b> (${p.kategori}) — ${formatRupiah(p.harga)}`)
                .join('\n');

            await sendMessage(
                chatId,
                `<b>DAFTAR MENU AZKARA KITCHEN (${products.length} Item)</b>\n\n${list}`
            );
        } catch (error) {
            console.error('[TELEGRAM /menu ERROR]:', error.message);
            await sendMessage(chatId, 'Gagal mengambil data menu dari database.');
        }
        return;
    }

    // 3. Command /cari <keyword> (Admin Only)
    const cariMatch = text.match(/^\/cari(?:@\S+)?(?:\s+(.+))?$/i);
    if (cariMatch) {
        if (!isAdmin(chatId)) {
            await sendMessage(chatId, 'Akses ditolak. Perintah ini hanya untuk admin Azkara Kitchen.');
            return;
        }

        const keyword = cariMatch[1] ? cariMatch[1].trim() : '';
        if (!keyword) {
            await sendMessage(
                chatId,
                'Gunakan format: <code>/cari nama_menu</code> (contoh: <code>/cari Es</code>)'
            );
            return;
        }

        try {
            const results = await productModel.searchProducts(keyword);
            if (!results.length) {
                await sendMessage(chatId, `Menu dengan kata kunci "<b>${keyword}</b>" tidak ditemukan.`);
                return;
            }

            const list = results
                .map((p, i) => `${i + 1}. <b>${p.nama}</b> (${p.kategori}) — ${formatRupiah(p.harga)}`)
                .join('\n');

            await sendMessage(
                chatId,
                `<b>HASIL PENCARIAN "${keyword}" (${results.length} ditemukan)</b>\n\n${list}`
            );
        } catch (error) {
            console.error('[TELEGRAM /cari ERROR]:', error.message);
            await sendMessage(chatId, 'Terjadi kesalahan saat mencari menu.');
        }
        return;
    }

    // 4. Command /ringkasan (Admin Only)
    if (/^\/ringkasan(?:@\S+)?$/i.test(text)) {
        if (!isAdmin(chatId)) {
            await sendMessage(chatId, 'Akses ditolak. Perintah ini hanya untuk admin Azkara Kitchen.');
            return;
        }

        try {
            const products = await productModel.getAllProducts();
            const categories = [...new Set(products.map((p) => p.kategori))];
            const prices = products.map((p) => Number(p.harga));
            const minPrice = prices.length ? formatRupiah(Math.min(...prices)) : 'Rp 0';
            const maxPrice = prices.length ? formatRupiah(Math.max(...prices)) : 'Rp 0';

            const summary = [
                '<b>RINGKASAN KATALOG AZKARA KITCHEN</b>',
                '',
                `<b>Total Menu:</b> ${products.length} produk`,
                `<b>Jumlah Kategori:</b> ${categories.length} (${categories.join(', ') || '-'})`,
                `<b>Rentang Harga:</b> ${minPrice} – ${maxPrice}`
            ].join('\n');

            await sendMessage(chatId, summary);
        } catch (error) {
            console.error('[TELEGRAM /ringkasan ERROR]:', error.message);
            await sendMessage(chatId, 'Gagal memuat ringkasan katalog.');
        }
        return;
    }

    // 5. Command tidak dikenali
    if (text.startsWith('/')) {
        await sendMessage(chatId, 'Perintah tidak dikenali. Ketik /start untuk melihat daftar perintah yang tersedia.');
    }
};

// Loop Long Polling ke Telegram Bot API (getUpdates)
const startPollingLoop = async () => {
    try {
        await callTelegramApi('deleteWebhook', { drop_pending_updates: false });
    } catch (err) {
        console.error('[TELEGRAM POLLING ERROR]:', err.message);
    }

    while (isPolling) {
        try {
            const updates = await callTelegramApi('getUpdates', {
                offset: lastUpdateId + 1,
                timeout: 20,
                allowed_updates: ['message']
            });

            for (const update of updates) {
                lastUpdateId = update.update_id;
                if (update.message) {
                    await handleIncomingMessage(update.message);
                }
            }
        } catch (error) {
            console.error('[TELEGRAM POLLING ERROR]:', error.message);
            await new Promise((resolve) => setTimeout(resolve, 3000));
        }
    }
};

// Inisialisasi Long Polling
const initBot = () => {
    if (process.env.NODE_ENV === 'test') return false;
    if (!telegramConfig.token) {
        console.warn('[TELEGRAM] TELEGRAM_BOT_TOKEN belum diatur. Bot polling tidak dijalankan.');
        return false;
    }
    if (isPolling) return true;

    isPolling = true;
    console.log('[TELEGRAM] Bot Long Polling aktif.');
    startPollingLoop();
    return true;
};

const stopBot = () => {
    isPolling = false;
};

module.exports = {
    initBot,
    stopBot,
    sendAdminNotification,
    notifyMenuActivity
};