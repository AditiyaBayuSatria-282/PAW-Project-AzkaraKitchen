const crypto = require('crypto');

const sha256 = (data) => crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');

class Block {
    constructor(index, timestamp, transaksi, previousHash = '') {
        this.index = index;
        this.timestamp = timestamp;
        this.transaksi = transaksi;
        this.previousHash = previousHash;
        this.nonce = 0;
        this.hash = this.calculateHash();
    }

    calculateHash() {
        return sha256({ index: this.index, timestamp: this.timestamp, transaksi: this.transaksi, previousHash: this.previousHash, nonce: this.nonce });
    }

    mineBlock(difficulty) {
        const target = '0'.repeat(difficulty);
        while (!this.hash.startsWith(target)) {
            this.nonce += 1;
            this.hash = this.calculateHash();
        }
    }
}

class AzkaraOrderChain {
    constructor() {
        this.difficulty = 3;
        const genesis = new Block(0, '2026-12-30T00:00:00Z', { info: 'Genesis Block Azkara Kitchen' }, '0');
        genesis.mineBlock(this.difficulty);
        this.chain = [genesis];
    }

    addBlock(transaksi) {
        const prev = this.chain[this.chain.length - 1];
        const block = new Block(this.chain.length, new Date().toISOString(), transaksi, prev.hash);
        block.mineBlock(this.difficulty);
        this.chain.push(block);
    }

    isChainValid() {
        for (let i = 1; i < this.chain.length; i++) {
            const curr = this.chain[i];
            const prev = this.chain[i - 1];
            if (curr.hash !== curr.calculateHash()) return false;
            if (curr.previousHash !== prev.hash) return false;
        }
        return true;
    }
}

class OrderSmartContract {
    constructor(orderId, totalHarga) {
        this.orderId = orderId;
        this.totalHarga = totalHarga;
        this.status = 'dibuat';
    }

    transition(nextStatus, paidAmount = 0) {
        const validNext = { dibuat: 'dibayar', dibayar: 'dikirim', dikirim: 'selesai' };
        if (validNext[this.status] !== nextStatus) {
            throw new Error(`REVERT: Transisi status tidak sah dari '${this.status}' ke '${nextStatus}'`);
        }
        if (nextStatus === 'dibayar' && paidAmount < this.totalHarga) {
            throw new Error(`REVERT: Pembayaran Rp ${paidAmount} kurang dari total Rp ${this.totalHarga}`);
        }
        this.status = nextStatus;
        return this.status;
    }
}

console.log('=== 1. SIMULASI BLOCKCHAIN & PROOF-OF-WORK (AZKARA KITCHEN) ===');
const ledger = new AzkaraOrderChain();
ledger.addBlock({ orderId: 'ORD-001', menu: 'Martabak Asin', qty: 2, total: 30000 });
ledger.addBlock({ orderId: 'ORD-002', menu: 'Es Lumut', qty: 3, total: 18000 });
console.log('Integritas rantai awal valid? :', ledger.isChainValid());

ledger.chain[1].transaksi.total = 3000;
console.log('Integritas setelah data diubah?:', ledger.isChainValid(), '(Hash blok tidak cocok!)');

console.log('\n=== 2. SIMULASI SMART CONTRACT PESANAN & REVERT ===');
const contract = new OrderSmartContract('ORD-001', 30000);
console.log('Status awal :', contract.status);
try {
    contract.transition('dikirim');
} catch (err) {
    console.log('Uji pelanggaran aturan ->', err.message);
}
console.log('State tetap terjaga   :', contract.status);
contract.transition('dibayar', 30000);
contract.transition('dikirim');
contract.transition('selesai');
console.log('Alur sah selesai      :', contract.status);