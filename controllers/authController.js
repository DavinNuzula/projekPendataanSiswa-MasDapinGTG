const bcrypt = require('bcrypt');
const pool = require('../config/database');

function showLogin(req, res) {
    if (req.session && req.session.user) {
        if (req.session.user.role === 'petugas') {
        return res.redirect('/petugas');
        }
        return res.redirect('/siswa');
    }
    return res.render('login', { error: null });
    }

async function login(req, res) {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.render('login', { error: 'Username dan password wajib diisi.' });
    }

    try {
        const [rows] = await pool.execute(
        'SELECT id, nama, username, password, role, kelas FROM users WHERE username = ? LIMIT 1',
        [username.trim()]
        );

        if (rows.length === 0) {
        return res.render('login', { error: 'Username atau password salah.' });
        }

        const user = rows[0];
        const cocok = await bcrypt.compare(password, user.password);

        if (!cocok) {
        return res.render('login', { error: 'Username atau password salah.' });
        }

        // Simpan sesi pengguna di server
        req.session.user = {
        id: user.id,
        nama: user.nama,
        username: user.username,
        role: user.role,
        kelas: user.kelas,
        };

        // Catat aktivitas login ke audit_log
        await pool.execute(
        'INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, ?)',
        [user.id, 'login', null]
        );

        if (user.role === 'petugas') {
        return res.redirect('/petugas');
        }
        return res.redirect('/siswa');
    } catch (err) {
        console.error('Error saat login:', err);
        return res.render('login', { error: 'Terjadi kesalahan pada server.' });
    }
}

// Tampilkan halaman register
function showRegister(req, res) {
    if (req.session.user) {
        return res.redirect(req.session.user.role === 'petugas' ? '/petugas' : '/siswa');
    }
    res.render('register', { error: null, formData: {} });
};

// Proses pendaftaran akun siswa baru
async function register(req, res) {
    const nama = (req.body.nama || '').trim();
    const username = (req.body.username || '').trim();
    const kelas = (req.body.kelas || '').trim();
    const password = req.body.password || '';
    const konfirmasiPassword = req.body.konfirmasi_password || '';

    const formData = { nama, username, kelas };

    // Validasi input dasar
    if (!nama || !username || !kelas || !password) {
        return res.render('register', {
            error: 'Semua field wajib diisi.',
            formData,
        });
    }

    if (password.length < 6) {
        return res.render('register', {
            error: 'Password minimal 6 karakter.',
            formData,
        });
    }

    if (password !== konfirmasiPassword) {
        return res.render('register', {
            error: 'Konfirmasi password tidak cocok.',
            formData,
        });
    }

    try {
        // Cek apakah username sudah dipakai
        const [existing] = await pool.query(
            'SELECT id FROM users WHERE username = ? LIMIT 1',
            [username]
        );

        if (existing.length > 0) {
            return res.render('register', {
                error: 'Username sudah terdaftar. Gunakan username lain.',
                formData,
            });
        }

        // Hash password dengan bcrypt 
        const hashedPassword = await bcrypt.hash(password, 10);

        // Simpan akun baru dengan role 'siswa' dan ambil insertId
        const [result] = await pool.query(
            'INSERT INTO users (nama, username, password, role, kelas) VALUES (?, ?, ?, ?, ?)',
            [nama, username, hashedPassword, 'siswa', kelas]
        );

        // Langsung buat session login
        req.session.user = {
            id: result.insertId,
            nama,
            username,
            role: 'siswa',
            kelas,
        };

        return res.redirect('/siswa');
    } catch (err) {
        console.error('Error saat register:', err);
        return res.render('register', {
            error: 'Terjadi kesalahan pada server saat mendaftarkan akun.',
            formData,
        });
    }
};

function logout(req, res) {
    req.session.destroy(() => {
        res.redirect('/login');
    });
}

module.exports = {
    showLogin,
    login,
    showRegister,
    register,
    logout,
};