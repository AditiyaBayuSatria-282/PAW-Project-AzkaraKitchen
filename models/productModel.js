const db = require('../config/database');

const getAllProducts = async () => {
    const result = await db.query('SELECT * FROM products ORDER BY id ASC');
    return result.rows;
};

const searchProducts = async (keyword) => {
    const result = await db.query(
        'SELECT * FROM products WHERE nama ILIKE $1 OR kategori ILIKE $1 ORDER BY id ASC',
        [`%${keyword}%`]
    );
    return result.rows;
};

const getProductById = async (id) => {
    const result = await db.query('SELECT * FROM products WHERE id = $1', [id]);
    return result.rows[0];
};

const createProduct = async (data) => {
    const result = await db.query(
        'INSERT INTO products (nama, harga, kategori, gambar) VALUES ($1, $2, $3, $4) RETURNING id',
        [data.nama, data.harga, data.kategori, data.gambar]
    );
    return result.rows[0].id;
};

const updateProduct = async (id, data) => {
    const result = await db.query(
        'UPDATE products SET nama=$1, harga=$2, kategori=$3, gambar=$4 WHERE id=$5',
        [data.nama, data.harga, data.kategori, data.gambar, id]
    );
    return result.rowCount;
};

const deleteProduct = async (id) => {
    const result = await db.query('DELETE FROM products WHERE id=$1', [id]);
    return result.rowCount;
};

module.exports = {
    getAllProducts,
    searchProducts,
    getProductById,
    createProduct,
    updateProduct,
    deleteProduct
};