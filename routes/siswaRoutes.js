const express = require('express');
const router = express.Router();
const siswaController = require('../controllers/siswaController');
const uploadFoto = require('../middlewares/uploadMiddleware');
const { requireRole } = require('../middlewares/authMiddleware');

const handleUploadFoto = (req, res, next) => {
    uploadFoto.single('foto')(req, res, (err) => {
        if (err) {
            const pesan = err.code === 'LIMIT_FILE_SIZE'
                ? 'Ukuran foto maksimal 2 MB.'
                : (err.message || 'Gagal mengunggah foto.');
            return res.redirect('/siswa?error=' + encodeURIComponent(pesan));
        }
        next();
    });
};

router.get('/siswa', requireRole('siswa'), siswaController.showDashboard);
router.post(
    '/siswa/pengajuan',
    requireRole('siswa'),
    handleUploadFoto,
    siswaController.savePengajuan
);

module.exports = router;