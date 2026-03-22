// routes/groups.js
const express = require('express');
const db = require('../database');
const router = express.Router();

// Middleware to check authentication
function requireAuth(req, res, next) {
  if (req.session.user) {
    next();
  } else {
    res.redirect('/login');
  }
}

// Get all groups for user
router.get('/', requireAuth, (req, res) => {
  const userId = req.session.user.id;
  
  const query = `
    SELECT g.*, 
           (SELECT COUNT(*) FROM group_members WHERE group_id = g.id) as member_count
    FROM groups g
    INNER JOIN group_members gm ON g.id = gm.group_id
    WHERE gm.user_id = ?
  `;
  
  db.all(query, [userId], (err, groups) => {
    if (err) {
      console.error(err);
      groups = [];
    }
    
    res.render('groups', {
      title: 'My Groups',
      user: req.session.user,
      groups: groups
    });
  });
});

// Create group
router.post('/create', requireAuth, (req, res) => {
  const { name, description } = req.body;
  const userId = req.session.user.id;
  
  db.run('INSERT INTO groups (name, description, created_by) VALUES (?, ?, ?)',
    [name, description, userId], function(err) {
    if (err) {
      console.error(err);
      return res.status(500).json({ success: false, message: 'Error creating group' });
    }
    
    const groupId = this.lastID;
    
    // Add creator as group member
    db.run('INSERT INTO group_members (group_id, user_id) VALUES (?, ?)', 
      [groupId, userId], function(err) {
      if (err) {
        console.error(err);
        return res.status(500).json({ success: false, message: 'Error adding member' });
      }
      
      res.json({ success: true, message: 'Group created successfully', groupId: groupId });
    });
  });
});

// Add shared expense
router.post('/:id/expense', requireAuth, (req, res) => {
  const groupId = req.params.id;
  const { amount, description, splitType, shares } = req.body;
  const paidBy = req.session.user.id;
  
  // Insert shared expense
  db.run('INSERT INTO shared_expenses (group_id, paid_by, amount, description, split_type) VALUES (?, ?, ?, ?, ?)',
    [groupId, paidBy, amount, description, splitType], function(err) {
    if (err) {
      console.error(err);
      return res.status(500).json({ success: false, message: 'Error adding shared expense' });
    }
    
    const expenseId = this.lastID;
    
    // Add expense shares
    const shareData = JSON.parse(shares);
    let processed = 0;
    
    for (const userId in shareData) {
      db.run('INSERT INTO expense_shares (shared_expense_id, user_id, share_amount) VALUES (?, ?, ?)',
        [expenseId, userId, shareData[userId]], function(err) {
        if (err) {
          console.error(err);
        }
        
        processed++;
        
        // Create notification for each user (except the payer)
        if (userId != paidBy) {
          const message = `You owe Rs. ${shareData[userId]} to ${req.session.user.username} for "${description}"`;
          db.run('INSERT INTO notifications (user_id, message, type) VALUES (?, ?, ?)',
            [userId, message, 'debt']);
        }
        
        if (processed === Object.keys(shareData).length) {
          res.json({ success: true, message: 'Shared expense added successfully' });
        }
      });
    }
  });
});

// Get group details
router.get('/:id', requireAuth, (req, res) => {
  const groupId = req.params.id;
  const userId = req.session.user.id;
  
  // Get group info
  db.get('SELECT * FROM groups WHERE id = ?', [groupId], (err, group) => {
    if (err || !group) {
      return res.status(404).render('404', { title: 'Group Not Found', user: req.session.user });
    }
    
    // Get group members
    db.all(`
      SELECT u.id, u.username, u.email 
      FROM users u 
      INNER JOIN group_members gm ON u.id = gm.user_id 
      WHERE gm.group_id = ?
    `, [groupId], (err, members) => {
      if (err) {
        members = [];
      }
      
      // Get shared expenses
      db.all(`
        SELECT se.*, u.username as paid_by_name,
               (SELECT GROUP_CONCAT(es.user_id || ':' || es.share_amount) 
                FROM expense_shares es 
                WHERE es.shared_expense_id = se.id) as shares
        FROM shared_expenses se
        INNER JOIN users u ON se.paid_by = u.id
        WHERE se.group_id = ?
        ORDER BY se.created_at DESC
      `, [groupId], (err, expenses) => {
        if (err) {
          expenses = [];
        }
        
        // Parse shares for each expense
        expenses.forEach(expense => {
          if (expense.shares) {
            expense.shareDetails = {};
            expense.shares.split(',').forEach(share => {
              const [userId, amount] = share.split(':');
              expense.shareDetails[userId] = parseFloat(amount);
            });
          }
        });
        
        // Calculate balances
        const balances = {};
        members.forEach(member => {
          balances[member.id] = 0;
        });
        
        expenses.forEach(expense => {
          // Add amount for payer
          balances[expense.paid_by] += parseFloat(expense.amount);
          
          // Subtract shares for each participant
          if (expense.shareDetails) {
            for (const userId in expense.shareDetails) {
              balances[userId] -= expense.shareDetails[userId];
            }
          }
        });
        
        res.render('group-details', {
          title: group.name,
          user: req.session.user,
          group: group,
          members: members,
          expenses: expenses,
          balances: balances
        });
      });
    });
  });
});
// Add this route to routes/groups.js

// Delete shared expense
router.delete('/expense/:id', requireAuth, (req, res) => {
    const expenseId = req.params.id;
    const userId = req.session.user.id;
    
    // First check if the user is the one who paid this expense
    db.get('SELECT * FROM shared_expenses WHERE id = ? AND paid_by = ?', [expenseId, userId], (err, expense) => {
        if (err || !expense) {
            return res.status(403).json({ success: false, message: 'You can only delete expenses you paid for' });
        }
        
        // Delete expense shares first
        db.run('DELETE FROM expense_shares WHERE shared_expense_id = ?', [expenseId], function(err) {
            if (err) {
                console.error(err);
                return res.status(500).json({ success: false, message: 'Error deleting expense shares' });
            }
            
            // Then delete the shared expense
            db.run('DELETE FROM shared_expenses WHERE id = ?', [expenseId], function(err) {
                if (err) {
                    console.error(err);
                    return res.status(500).json({ success: false, message: 'Error deleting expense' });
                }
                
                res.json({ success: true, message: 'Expense deleted successfully' });
            });
        });
    });
});

module.exports = router;