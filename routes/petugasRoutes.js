const express = require('express');
const router = express.Router();
const petugasController = require('../controllers/petugasController');
const { requireRole } = require('../middlewares/authMiddleware');

router.get('/petugas', requireRole('petugas'), petugasController.showDashboard);
router.get('/petugas/audit-log', requireRole('petugas'), petugasController.showAuditLog);
router.get('/petugas/ekspor', requireRole('petugas'), petugasController.exportCsv);
router.get('/petugas/pengajuan/:id', requireRole('petugas'), petugasController.showDetail);
router.post('/petugas/pengajuan/:id', requireRole('petugas'), petugasController.updatePengajuan);

module.exports = router;