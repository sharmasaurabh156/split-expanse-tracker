const express = require('express');
const db = require('../database');
const router = express.Router();

function requireAuth(req, res, next) {
    if (req.session.user) {
        next();
    } else {
        res.redirect('/login');
    }
}

router.get('/', requireAuth, (req, res) => {
    const userId = req.session.user.id;
    
    db.all('SELECT * FROM budgets WHERE user_id = ?', [userId], (err, budgets) => {
        if (err) {
            console.error(err);
            budgets = [];
        }
        
        res.render('budgets', {
            title: 'My Budgets',
            user: req.session.user,
            budgets: budgets
        });
    });
});

router.post('/add', requireAuth, (req, res) => {
    const { category, amount, month, year } = req.body;
    const userId = req.session.user.id;
    
    db.run('INSERT INTO budgets (user_id, category, amount, month, year) VALUES (?, ?, ?, ?, ?)',
        [userId, category, amount, month, year], function(err) {
        if (err) {
            console.error(err);
            return res.status(500).json({ success: false, message: 'Error adding budget' });
        }
        
        res.json({ success: true, message: 'Budget added successfully' });
    });
});

router.delete('/:id', requireAuth, (req, res) => {
    const budgetId = req.params.id;
    const userId = req.session.user.id;
    
    db.run('DELETE FROM budgets WHERE id = ? AND user_id = ?', [budgetId, userId], function(err) {
        if (err) {
            console.error(err);
            return res.status(500).json({ success: false, message: 'Error deleting budget' });
        }
        
        res.json({ success: true, message: 'Budget deleted successfully' });
    });
});

module.exports = router;