/**
 * Memformat nominal angka menjadi format mata uang Rupiah (IDR).
 * @param {number|string} amount - Nominal harga yang akan diformat.
 * @returns {string} String harga dalam format Rupiah (contoh: "Rp 15.000").
 */
const formatRupiah = (amount) => {
    const numericValue = Number(amount) || 0;
    return 'Rp ' + numericValue.toLocaleString('id-ID');
};

module.exports = { formatRupiah };