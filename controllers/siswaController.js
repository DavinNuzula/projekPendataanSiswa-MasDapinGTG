const fs = require('fs');
const path = require('path');
const pool = require('../config/database');

const ALLOWED_STATUS_TINGGAL = [
    'bersama_orang_tua',
    'wali_keluarga',
    'kos',
    'lainnya',
    'tidak_ingin_menjawab',
];

const ALLOWED_KONDISI_HUNIAN = [
    'layak',
    'cukup',
    'perlu_perbaikan',
    'tidak_ingin_menjawab',
];

const ALLOWED_KONDISI_KELUARGA = [
    'tinggal_dengan_orang_tua',
    'salah_satu_orang_tua',
    'wali_keluarga',
    'lainnya',
    'tidak_ingin_menjawab',
];

function hapusFileUpload(filename) {
    if (!filename) return;
    const targetPath = path.join(__dirname, '..', 'public', 'uploads', filename);
    if (fs.existsSync(targetPath)) {
        fs.unlinkSync(targetPath);
    }
}

async function showDashboard(req, res) {
    const userId = req.session.user.id;

    try {
        // Ambil data pengajuan milik siswa yang sedang login
        const [rows] = await pool.execute(
            `SELECT id, user_id, alamat, status_tinggal, kondisi_hunian, kondisi_keluarga,
                    kendala, foto, status, pesan_siswa, updated_at
            FROM pengajuan
            WHERE user_id = ?
            LIMIT 1`,
            [userId]
        );

        const pengajuan = rows.length > 0 ? rows[0] : null;

        // Catat aksi 'lihat' ke audit_log
        await pool.execute(
            'INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, ?)',
            [userId, 'lihat', pengajuan ? pengajuan.id : null]
        );

        return res.render('siswa', {
            user: req.session.user,
            pengajuan,
            success: req.query.success || null,
            error: req.query.error || null,
        });
    } catch (err) {
        console.error('Error memuat dashboard siswa:', err);
        return res.render('siswa', {
            user: req.session.user,
            pengajuan: null,
            success: null,
            error: 'Gagal memuat data pengajuan.',
        });
    }
}

async function savePengajuan(req, res) {
    const userId = req.session.user.id;
    const alamat = (req.body.alamat || '').trim();
    const { status_tinggal, kondisi_hunian, kondisi_keluarga } = req.body;
    const kendala = (req.body.kendala || '').trim();

    // Ambil nama file baru jika siswa mengunggah foto
    const fotoBaru = req.file ? req.file.filename : null;

    if (!alamat) {
        hapusFileUpload(fotoBaru);
        return res.redirect('/siswa?error=' + encodeURIComponent('Alamat tempat tinggal wajib diisi.'));
    }

    if (
        !ALLOWED_STATUS_TINGGAL.includes(status_tinggal) ||
        !ALLOWED_KONDISI_HUNIAN.includes(kondisi_hunian) ||
        !ALLOWED_KONDISI_KELUARGA.includes(kondisi_keluarga)
    ) {
        hapusFileUpload(fotoBaru);
        return res.redirect('/siswa?error=' + encodeURIComponent('Pilihan kondisi tidak valid.'));
    }

    try {
        const [existing] = await pool.execute(
            'SELECT id, foto FROM pengajuan WHERE user_id = ? LIMIT 1',
            [userId]
        );

        let pengajuanId;

        if (existing.length === 0) {
            // Belum pernah mengisi -> simpan data baru beserta foto pertama (jika ada)
            const [result] = await pool.execute(
                `INSERT INTO pengajuan
                (user_id, alamat, status_tinggal, kondisi_hunian, kondisi_keluarga, kendala, foto)
                VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [userId, alamat, status_tinggal, kondisi_hunian, kondisi_keluarga, kendala || null, fotoBaru]
            );
            pengajuanId = result.insertId;
        } else {
            // Sudah pernah mengisi -> maksimal 1 foto per siswa
            pengajuanId = existing[0].id;
            const fotoLama = existing[0].foto || null;
            let fotoFinal = fotoLama;

            if (fotoLama && fotoBaru) {
                // Sudah punya 1 foto, hapus file baru agar tidak menumpuk
                hapusFileUpload(fotoBaru);
            } else if (!fotoLama && fotoBaru) {
                // Sebelumnya belum sempat upload foto saat pengisian pertama
                fotoFinal = fotoBaru;
            }

            await pool.execute(
                `UPDATE pengajuan
                SET alamat = ?, status_tinggal = ?, kondisi_hunian = ?, kondisi_keluarga = ?,
                    kendala = ?, foto = ?
                WHERE user_id = ?`,
                [alamat, status_tinggal, kondisi_hunian, kondisi_keluarga, kendala || null, fotoFinal, userId]
            );
        }

        // Catat aksi 'ubah' ke audit_log
        await pool.execute(
            'INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, ?)',
            [userId, 'ubah', pengajuanId]
        );

        return res.redirect('/siswa?success=' + encodeURIComponent('Data kondisi berhasil disimpan.'));
    } catch (err) {
        hapusFileUpload(fotoBaru);
        console.error('Error menyimpan pengajuan siswa:', err);
        return res.redirect('/siswa?error=' + encodeURIComponent('Terjadi kesalahan saat menyimpan data.'));
    }
}

module.exports = {
    showDashboard,
    savePengajuan,
};