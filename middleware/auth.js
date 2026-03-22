// middleware/auth.js
function requireAuth(req, res, next) {
    if (req.session.user) {
        next();
    } else {
        res.redirect('/login');
    }
}

function requireUnauth(req, res, next) {
    if (!req.session.user) {
        next();
    } else {
        res.redirect('/dashboard');
    }
}

function attachUserData(req, res, next) {
    if (req.session.user) {
        res.locals.user = req.session.user;
    }
    next();
}

module.exports = {
    requireAuth,
    requireUnauth,
    attachUserData
};