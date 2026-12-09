const productModel = require('../models/productModel');

const renderHome = async (req, res) => {
    try {
        const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
        const products = search
            ? await productModel.searchProducts(search)
            : await productModel.getAllProducts();

        res.render('index', { title: 'Azkara Kitchen', products, search });
    } catch (err) {
        console.error('ERROR SAAT READ:', err);
        res.status(500).send('Gagal mengambil data dari database.');
    }
};

module.exports = { renderHome };