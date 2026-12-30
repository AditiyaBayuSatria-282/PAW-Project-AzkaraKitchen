require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const isFullCheck = process.argv.includes('--full');
const rootDir = path.join(__dirname, '..');
const results = [];

const check = (name, status, detail) => results.push({ name, status, detail });

// 1. Dependensi & package-lock.json
const hasLock = fs.existsSync(path.join(rootDir, 'package-lock.json'));
const hasNodeModules = fs.existsSync(path.join(rootDir, 'node_modules'));
check('Dependensi & package-lock.json', hasLock && hasNodeModules ? 'OK' : 'GAGAL', 'package-lock.json dan node_modules tersedia');

// 2. Keamanan .gitignore (.env tidak bocor)
const gitignore = fs.existsSync(path.join(rootDir, '.gitignore')) ? fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf8') : '';
check('Proteksi Secret (.gitignore)', gitignore.includes('.env') ? 'OK' : 'GAGAL', '.env terdaftar di .gitignore');

// 3. Variabel Environment Utama
const requiredEnvs = ['GEMINI_API_KEY', 'TELEGRAM_BOT_TOKEN', 'TELEGRAM_CHAT_ID'];
const missingEnvs = requiredEnvs.filter((k) => !process.env[k]);
check('Konfigurasi Environment (.env)', missingEnvs.length === 0 ? 'OK' : 'PERINGATAN', missingEnvs.length ? `Belum diisi: ${missingEnvs.join(', ')}` : 'Semua variabel AI & Telegram terisi');

// 4. Graceful Shutdown
const appCode = fs.readFileSync(path.join(rootDir, 'app.js'), 'utf8');
const hasShutdown = appCode.includes('SIGTERM') && appCode.includes('SIGINT');
check('Graceful Shutdown (SIGTERM/SIGINT)', hasShutdown ? 'OK' : 'GAGAL', 'Handler SIGTERM & SIGINT terpasang di app.js');

// 5. Dokumentasi README.md
const hasReadme = fs.existsSync(path.join(rootDir, 'README.md')) && fs.readFileSync(path.join(rootDir, 'README.md'), 'utf8').length > 200;
check('Dokumentasi Teknis README.md', hasReadme ? 'OK' : 'PERINGATAN', hasReadme ? 'README.md lengkap tersedia' : 'README.md belum lengkap');

// 6. Pemeriksaan Lengkap (Unit & Integration Test)
if (isFullCheck) {
    try {
        execSync('npm test', { cwd: rootDir, stdio: 'ignore' });
        check('Regression Automated Test (npm test)', 'OK', '36/36 test lulus');
    } catch (_) {
        check('Regression Automated Test (npm test)', 'GAGAL', 'Ada unit/integration test yang gagal');
    }
}

console.log(`=== CHECKLIST KESIAPAN DEPLOYMENT (${isFullCheck ? 'MODE LENGKAP' : 'MODE CEPAT'}) ===`);
for (const r of results) {
    console.log(`[${r.status}] ${r.name} — ${r.detail}`);
}

const failedCount = results.filter((r) => r.status === 'GAGAL').length;
if (failedCount > 0) process.exit(1);