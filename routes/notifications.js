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
    
    db.all('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC', [userId], (err, notifications) => {
        if (err) {
            console.error(err);
            notifications = [];
        }
        
        res.render('notifications', {
            title: 'Notifications',
            user: req.session.user,
            notifications: notifications
        });
    });
});

router.post('/:id/mark-read', requireAuth, (req, res) => {
    const notificationId = req.params.id;
    const userId = req.session.user.id;
    
    db.run('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [notificationId, userId], function(err) {
        if (err) {
            console.error(err);
            return res.status(500).json({ success: false, message: 'Error updating notification' });
        }
        
        res.json({ success: true, message: 'Notification marked as read' });
    });
});

module.exports = router;