const productModel = require('../models/productModel');
const telegramService = require('../services/telegram.service');

const isValidId = (id) => /^\d+$/.test(id);

const sanitizeText = (value) => {
    return String(value).trim().replace(/<[^>]*>/g, '');
};

const validateProduct = (body) => {
    const { nama, harga, kategori } = body;
    if (typeof nama !== 'string' || typeof kategori !== 'string') {
        return 'nama dan kategori harus berupa teks';
    }
    if (!nama.trim() || !kategori.trim()) {
        return 'nama dan kategori wajib diisi';
    }
    if (nama.trim().length > 100 || kategori.trim().length > 50) {
        return 'nama atau kategori melebihi batas karakter';
    }
    if (
        harga === undefined ||
        harga === null ||
        harga === '' ||
        typeof harga === 'boolean' ||
        isNaN(Number(harga)) ||
        Number(harga) < 0
    ) {
        return 'harga harus berupa angka yang valid';
    }
    if (Number(harga) > 100000000) {
        return 'harga melebihi batas maksimal (Rp 100.000.000)';
    }
    return null;
};

const getStatus = (req, res) => {
    res.json({ status: 'success', message: 'API berjalan lancar' });
};

const getProducts = async (req, res) => {
    try {
        const products = await productModel.getAllProducts();
        res.json(products);
    } catch (error) {
        console.error('ERROR SAAT READ:', error);
        res.status(500).json({ error: error.message });
    }
};

const getProductById = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: 'ID tidak valid' });
        }
        const product = await productModel.getProductById(req.params.id);
        if (!product) {
            return res.status(404).json({ message: 'Produk tidak ditemukan' });
        }
        res.json(product);
    } catch (error) {
        console.error('ERROR SAAT READ BY ID:', error);
        res.status(500).json({ error: error.message });
    }
};

const createProduct = async (req, res) => {
    try {
        const errorMsg = validateProduct(req.body);
        if (errorMsg) {
            return res.status(400).json({ message: errorMsg });
        }
        const cleanData = {
            nama: sanitizeText(req.body.nama),
            harga: Number(req.body.harga),
            kategori: sanitizeText(req.body.kategori),
            gambar: req.body.gambar ? String(req.body.gambar).trim() : '/image/download.webp'
        };
        const newId = await productModel.createProduct(cleanData);

        await telegramService.notifyMenuActivity(
            'MENU BARU DITAMBAHKAN',
            { id: newId, ...cleanData },
            'Berhasil disimpan ke katalog'
        );

        res.status(201).json({ message: 'Produk berhasil ditambahkan', id: newId });
    } catch (error) {
        console.error('ERROR SAAT INSERT:', error);
        res.status(500).json({ error: error.message });
    }
};

const updateProduct = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: 'ID tidak valid' });
        }
        const errorMsg = validateProduct(req.body);
        if (errorMsg) {
            return res.status(400).json({ message: errorMsg });
        }
        const cleanData = {
            nama: sanitizeText(req.body.nama),
            harga: Number(req.body.harga),
            kategori: sanitizeText(req.body.kategori),
            gambar: req.body.gambar ? String(req.body.gambar).trim() : '/image/download.webp'
        };
        const updated = await productModel.updateProduct(req.params.id, cleanData);
        if (updated === 0) {
            return res.status(404).json({ message: 'Produk tidak ditemukan' });
        }

        await telegramService.notifyMenuActivity(
            'PERUBAHAN DATA MENU',
            { id: req.params.id, ...cleanData },
            'Berhasil diperbarui'
        );

        res.json({ message: 'Produk berhasil diperbarui', updated });
    } catch (error) {
        console.error('ERROR SAAT UPDATE:', error);
        res.status(500).json({ error: error.message });
    }
};

const deleteProduct = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({ message: 'ID tidak valid' });
        }
        const existing = await productModel.getProductById(req.params.id);
        const deleted = await productModel.deleteProduct(req.params.id);
        if (deleted === 0) {
            return res.status(404).json({ message: 'Produk tidak ditemukan' });
        }

        await telegramService.notifyMenuActivity(
            'MENU DIHAPUS',
            { id: req.params.id, nama: existing ? existing.nama : '-' },
            'Berhasil dihapus dari katalog'
        );

        res.json({ message: 'Produk berhasil dihapus', deleted });
    } catch (error) {
        console.error('ERROR SAAT DELETE:', error);
        res.status(500).json({ error: error.message });
    }
};

module.exports = {
    getStatus,
    getProducts,
    getProductById,
    createProduct,
    updateProduct,
    deleteProduct
};