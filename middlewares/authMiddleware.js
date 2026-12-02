function requireLogin(req, res, next) {
    if (!req.session || !req.session.user) {
        return res.redirect('/login');
    }
    return next();
}

function requireRole(role) {
    return (req, res, next) => {
        if (!req.session || !req.session.user) {
        return res.redirect('/login');
        }
        if (req.session.user.role !== role) {
        return res.status(403).send('Akses ditolak: hak akses tidak sesuai.');
        }
        return next();
    };
}

module.exports = {
    requireLogin,
    requireRole,
};