// routes/expenses.js
const express = require('express');
const db = require('../database');
const { requireAuth } = require('../middleware/auth');
const router = express.Router();

// Middleware to check authentication
function requireAuth(req, res, next) {
  if (req.session.user) {
    next();
  } else {
    res.redirect('/login');
  }
}

// Get all expenses
router.get('/', requireAuth, (req, res) => {
  const userId = req.session.user.id;
  
  db.all('SELECT * FROM expenses WHERE user_id = ? ORDER BY date DESC', [userId], (err, expenses) => {
    if (err) {
      console.error(err);
      expenses = [];
    }
    
    res.render('expenses', {
      title: 'My Expenses',
      user: req.session.user,
      expenses: expenses
    });
  });
});

// Add expense
router.post('/add', requireAuth, (req, res) => {
  const { amount, description, category, type } = req.body;
  const userId = req.session.user.id;
  
  db.run('INSERT INTO expenses (user_id, amount, description, category, type) VALUES (?, ?, ?, ?, ?)',
    [userId, amount, description, category, type], function(err) {
    if (err) {
      console.error(err);
      return res.status(500).json({ success: false, message: 'Error adding expense' });
    }
    
    res.json({ success: true, message: 'Expense added successfully' });
  });
});

// Delete expense
router.delete('/:id', requireAuth, (req, res) => {
  const expenseId = req.params.id;
  const userId = req.session.user.id;
  
  db.run('DELETE FROM expenses WHERE id = ? AND user_id = ?', [expenseId, userId], function(err) {
    if (err) {
      console.error(err);
      return res.status(500).json({ success: false, message: 'Error deleting expense' });
    }
    
    res.json({ success: true, message: 'Expense deleted successfully' });
  });
});

module.exports = router;
// routes/expenses.js


// Remove the local requireAuth function and use the imported one

// Get all expenses
router.get('/', requireAuth, (req, res) => {
  const userId = req.session.user.id;
  
  db.all('SELECT * FROM expenses WHERE user_id = ? ORDER BY date DESC', [userId], (err, expenses) => {
    if (err) {
      console.error(err);
      expenses = [];
    }
    
    res.render('expenses', {
      title: 'My Expenses',
      user: req.session.user,
      expenses: expenses
    });
  });
});

// ... rest of the code remains the same