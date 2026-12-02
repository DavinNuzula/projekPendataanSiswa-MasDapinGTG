const pool = require('../config/database');

const ALLOWED_STATUS_PENGAJUAN = [
    'belum_ditinjau',
    'perlu_komunikasi',
    'dirujuk_bk',
    'dalam_pendampingan',
    'selesai',
];

function getInitialRingkasan() {
    return {
        belum_ditinjau: 0,
        perlu_komunikasi: 0,
        dirujuk_bk: 0,
        dalam_pendampingan: 0,
        selesai: 0,
    };
}

async function showDashboard(req, res) {
    const userId = req.session.user.id;
    const q = (req.query.q || '').trim();
    const statusFilter = (req.query.status || '').trim();

    try {
        // 1. Hitung jumlah per status
        const [counts] = await pool.execute(
        'SELECT status, COUNT(*) AS jumlah FROM pengajuan GROUP BY status'
        );

        const ringkasan = getInitialRingkasan();
        for (const row of counts) {
        if (Object.prototype.hasOwnProperty.call(ringkasan, row.status)) {
            ringkasan[row.status] = Number(row.jumlah);
        }
        }

        // 2. Ambil daftar pengajuan dengan filter opsional (termasuk p.foto)
        let sql = `
        SELECT p.id, p.foto, p.status, p.updated_at, u.nama, u.kelas
        FROM pengajuan p
        JOIN users u ON p.user_id = u.id
        WHERE 1 = 1
        `;
        const params = [];

        if (q) {
        sql += ' AND u.nama LIKE ?';
        params.push(`%${q}%`);
        }

        if (statusFilter && ALLOWED_STATUS_PENGAJUAN.includes(statusFilter)) {
        sql += ' AND p.status = ?';
        params.push(statusFilter);
        }

        sql += ' ORDER BY p.updated_at DESC';

        const [daftarPengajuan] = await pool.execute(sql, params);

        // 3. Catat aksi 'lihat' ke audit_log
        await pool.execute(
        'INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, ?)',
        [userId, 'lihat', null]
        );

        return res.render('petugas', {
            user: req.session.user,
            ringkasan,
            daftarPengajuan,
            filter: { q, status: statusFilter },
            success: req.query.success || null,
        });
        
    } catch (err) {
        console.error('Error memuat dashboard petugas:', err);
        return res.status(500).send('Terjadi kesalahan saat memuat dashboard petugas.');
    }
}

async function showDetail(req, res) {
    const userId = req.session.user.id;
    const pengajuanId = Number(req.params.id);

    if (!Number.isInteger(pengajuanId) || pengajuanId <= 0) {
        return res.status(400).send('ID pengajuan tidak valid.');
    }

    try {
        const [rows] = await pool.execute(
        `SELECT p.*, u.nama, u.kelas, u.username
        FROM pengajuan p
        JOIN users u ON p.user_id = u.id
        WHERE p.id = ?
        LIMIT 1`,
        [pengajuanId]
        );

        if (rows.length === 0) {
        return res.status(404).send('Data pengajuan tidak ditemukan.');
        }

        const detail = rows[0];

        // Catat aksi 'lihat' ke audit_log
        await pool.execute(
        'INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, ?)',
        [userId, 'lihat', pengajuanId]
        );

        const [logs] = await pool.execute(
        `SELECT a.id, a.aksi, a.pengajuan_id, a.waktu, u.username
        FROM audit_log a
        JOIN users u ON a.user_id = u.id
        WHERE a.pengajuan_id = ?
        ORDER BY a.waktu DESC`,
        [pengajuanId]
        );

        return res.render('detail-log', {
        user: req.session.user,
        detail,
        logs,
        success: req.query.success || null,
        });
    } catch (err) {
        console.error('Error memuat detail pengajuan:', err);
        return res.status(500).send('Terjadi kesalahan saat memuat detail pengajuan.');
    }
}

async function updatePengajuan(req, res) {
    const userId = req.session.user.id;
    const pengajuanId = Number(req.params.id);
    const { status } = req.body;
    const pesanSiswa = (req.body.pesan_siswa || '').trim();
    const catatanInternal = (req.body.catatan_internal || '').trim();

    if (!Number.isInteger(pengajuanId) || pengajuanId <= 0) {
        return res.status(400).send('ID pengajuan tidak valid.');
    }

    if (!ALLOWED_STATUS_PENGAJUAN.includes(status)) {
        return res.status(400).send('Status tindak lanjut tidak valid.');
    }

    try {
        const [result] = await pool.execute(
        `UPDATE pengajuan
        SET status = ?, pesan_siswa = ?, catatan_internal = ?
        WHERE id = ?`,
        [status, pesanSiswa || null, catatanInternal || null, pengajuanId]
        );

        if (result.affectedRows === 0) {
        return res.status(404).send('Data pengajuan tidak ditemukan.');
        }

        // Catat aksi 'ubah' ke audit_log
        await pool.execute(
        'INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, ?)',
        [userId, 'ubah', pengajuanId]
        );

        return res.redirect(
            '/petugas?success=' + encodeURIComponent('Data tindak lanjut siswa berhasil diperbarui.')
        );
    } catch (err) {
        console.error('Error memperbarui pengajuan:', err);
        return res.status(500).send('Terjadi kesalahan saat menyimpan perubahan.');
    }
}

async function showAuditLog(req, res) {
    const userId = req.session.user.id;

    try {
        const [logs] = await pool.execute(
        `SELECT a.id, a.aksi, a.pengajuan_id, a.waktu, u.username, u.role
        FROM audit_log a
        JOIN users u ON a.user_id = u.id
        ORDER BY a.waktu DESC
        LIMIT 200`
        );

        await pool.execute(
        'INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, ?)',
        [userId, 'lihat', null]
        );

        return res.render('detail-log', {
        user: req.session.user,
        detail: null,
        logs,
        success: null,
        });
    } catch (err) {
        console.error('Error memuat audit log:', err);
        return res.status(500).send('Terjadi kesalahan saat memuat audit log.');
    }
}

function escapeCsv(val) {
    if (val === null || val === undefined) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
}

async function exportCsv(req, res) {
    const userId = req.session.user.id;

    try {
        const [rows] = await pool.execute(
        `SELECT p.id, u.nama, u.kelas, p.alamat, p.status_tinggal,
                p.kondisi_hunian, p.kondisi_keluarga, p.kendala, p.status,
                p.pesan_siswa, p.catatan_internal, p.updated_at
        FROM pengajuan p
        JOIN users u ON p.user_id = u.id
        ORDER BY p.id ASC`
        );

        const headers = [
        'ID',
        'Nama Siswa',
        'Kelas',
        'Alamat',
        'Status Tinggal',
        'Kondisi Hunian',
        'Kondisi Keluarga',
        'Kendala',
        'Status',
        'Pesan Siswa',
        'Catatan Internal',
        'Diperbarui',
        ];

        const lines = [
        headers.map(escapeCsv).join(','),
        ...rows.map((r) =>
            [
            r.id,
            r.nama,
            r.kelas,
            r.alamat,
            r.status_tinggal,
            r.kondisi_hunian,
            r.kondisi_keluarga,
            r.kendala,
            r.status,
            r.pesan_siswa,
            r.catatan_internal,
            r.updated_at,
            ]
            .map(escapeCsv)
            .join(',')
        ),
        ];

        // Catat aksi 'ekspor' ke audit_log
        await pool.execute(
        'INSERT INTO audit_log (user_id, aksi, pengajuan_id) VALUES (?, ?, ?)',
        [userId, 'ekspor', null]
        );

        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="laporan-pengajuan-siswa.csv"');
        return res.send('\uFEFF' + lines.join('\r\n'));
    } catch (err) {
        console.error('Error ekspor CSV:', err);
        return res.status(500).send('Gagal mengekspor laporan.');
    }
}

module.exports = {
    showDashboard,
    showDetail,
    updatePengajuan,
    showAuditLog,
    exportCsv,
};