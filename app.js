require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');

const pool = require('./config/database');

const app = express();
const PORT = process.env.PORT || 3000;

// Buat uploud file
app.use(express.static('public'));

// Konfigurasi EJS
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Middleware baca data form & JSON
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Konfigurasi session login
app.use(
    session({
        secret: process.env.SESSION_SECRET || 'rahasia-lokal',
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            maxAge: 1000 * 60 * 60 * 2,
        },
    })
);

// Route sementara untuk cek server jalan
app.get('/', (req, res) => {
    if (!req.session.user) {
        return res.redirect('/login');
    }
    if (req.session.user.role === 'petugas') {
        return res.redirect('/petugas');
    }
    return res.redirect('/siswa');
});

const authRoutes = require('./routes/authRoutes');
const siswaRoutes = require('./routes/siswaRoutes');
const petugasRoutes = require('./routes/petugasRoutes');

app.use('/', authRoutes);
app.use('/', siswaRoutes);
app.use('/', petugasRoutes);

// Cek koneksi database saat server dijalankan
app.listen(PORT, async () => {
    try {
        const conn = await pool.getConnection();
        conn.release();
        console.log(`Database MySQL terhubung. Server jalan di http://localhost:${PORT}`);
    } catch (err) {
        console.error('Server jalan, tapi gagal konek ke MySQL:', err.message);
    }
});