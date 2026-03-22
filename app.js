// app.js - UPDATED AND FIXED VERSION
const express = require('express');
const session = require('express-session');
const path = require('path');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const { processAICommand } = require('./services/aiService');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));

// Session configuration
app.use(session({
  secret: 'split-expense-tracker-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false }
}));

// Set EJS as template engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Simple in-memory database
let users = [];
let expenses = [];
let groups = [];
let notifications = [];
let sharedExpenses = [];

// Middleware to check authentication
function requireAuth(req, res, next) {
  if (req.session.user) {
    next();
  } else {
    res.redirect('/login');
  }
}

// Attach user to all views
app.use((req, res, next) => {
  res.locals.user = req.session.user || null;
  next();
});

// Routes

// Home route
app.get('/', (req, res) => {
  if (req.session.user) {
    res.redirect('/dashboard');
  } else {
    res.render('index', { title: 'Split Expense Tracker' });
  }
});

// Register
app.get('/register', (req, res) => {
  res.render('register', { title: 'Register' });
});

app.post('/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    
    // Check if user exists
    const existingUser = users.find(u => u.email === email || u.username === username);
    if (existingUser) {
      return res.render('register', { error: 'User already exists', title: 'Register' });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Create user
    const user = {
      id: users.length + 1,
      username,
      email,
      password: hashedPassword
    };
    
    users.push(user);
    console.log('New user registered:', user.username);
    
    // Auto login after registration
    req.session.user = {
      id: user.id,
      username: user.username,
      email: user.email
    };
    
    res.redirect('/dashboard');
  } catch (error) {
    console.error('Registration error:', error);
    res.render('register', { error: 'Registration failed', title: 'Register' });
  }
});

// Login
app.get('/login', (req, res) => {
  res.render('login', { title: 'Login' });
});

app.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const user = users.find(u => u.email === email);
    if (!user) {
      return res.render('login', { error: 'Invalid email or password', title: 'Login' });
    }
    
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.render('login', { error: 'Invalid email or password', title: 'Login' });
    }
    
    req.session.user = {
      id: user.id,
      username: user.username,
      email: user.email
    };
    
    console.log('User logged in:', user.username);
    res.redirect('/dashboard');
  } catch (error) {
    console.error('Login error:', error);
    res.render('login', { error: 'Login failed', title: 'Login' });
  }
});

// Logout
app.get('/logout', (req, res) => {
  req.session.destroy();
  res.redirect('/');
});

// Dashboard
app.get('/dashboard', requireAuth, (req, res) => {
  const userExpenses = expenses.filter(e => e.user_id === req.session.user.id);
  const userGroups = groups.filter(g => g.members.includes(req.session.user.id));
  const userNotifications = notifications.filter(n => n.user_id === req.session.user.id);
  
  // Get shared expenses from user's groups
  const groupIds = userGroups.map(g => g.id);
  const userSharedExpenses = sharedExpenses.filter(se => groupIds.includes(se.group_id));
  
  // Combine ALL expenses for calculations (including statistics)
  const allExpensesForStats = [
    ...userExpenses,
    ...userSharedExpenses.map(se => ({...se, expenseType: 'shared'}))
  ];
  
  // Get only recent 5 for display in table
  const displayExpenses = [
    ...userExpenses.map(e => ({...e, expenseType: 'personal'})),
    ...userSharedExpenses.map(se => ({...se, amount: se.amount, expenseType: 'shared', date: se.created_at}))
  ].sort((a, b) => new Date(b.date || b.created_at) - new Date(a.date || a.created_at)).slice(0, 5);
  
  console.log('Dashboard - User expenses:', userExpenses.length);
  console.log('Dashboard - All expenses for stats:', allExpensesForStats.length);
  console.log('Dashboard - Income entries:', userExpenses.filter(e => e.type === 'income').length);
  
  res.render('dashboard', {
    title: 'Dashboard',
    user: req.session.user,
    expenses: displayExpenses,
    allExpenses: allExpensesForStats,
    groups: userGroups,
    budgets: [],
    notifications: userNotifications.slice(0, 5)
  });
});

// Expenses Page
app.get('/expenses', requireAuth, (req, res) => {
  const userExpenses = expenses.filter(e => e.user_id === req.session.user.id);
  
  console.log('Expenses page - User expenses:', userExpenses.length);
  
  res.render('expenses', {
    title: 'My Expenses',
    user: req.session.user,
    expenses: userExpenses
  });
});

// Add Expense - FIXED VERSION (No server-side validation blocking)
app.post('/expenses/add', requireAuth, (req, res) => {
  try {
    const { amount, description, category, type } = req.body;
    const userId = req.session.user.id;
    
    console.log('Adding expense:', { amount, description, category, type, userId });
    
    // Validate required fields
    if (!description || description.trim() === '') {
      return res.json({ 
        success: false, 
        message: 'Description is required' 
      });
    }
    
    if (!amount || parseFloat(amount) <= 0) {
      return res.json({ 
        success: false, 
        message: 'Amount must be greater than 0' 
      });
    }
    
    // Create expense object with user input
    const expense = {
      id: expenses.length + 1,
      user_id: userId,
      amount: parseFloat(amount),
      description: description.trim(),
      category: category ? category.trim() : 'General',
      type: type || 'expense',
      date: new Date()
    };
    
    expenses.push(expense);
    console.log('Expense added successfully:', expense);
    console.log('Total expenses now:', expenses.length);
    
    // Add a notification for the new expense
    const notification = {
      id: notifications.length + 1,
      user_id: userId,
      message: `Added ${type}: ${description} - ₹${amount}`,
      date: new Date()
    };
    notifications.push(notification);
    
    res.json({ 
      success: true, 
      message: `${type === 'income' ? 'Income' : 'Expense'} added successfully!` 
    });
  } catch (error) {
    console.error('Error adding expense:', error);
    res.json({ 
      success: false, 
      message: 'Error adding expense. Please try again.' 
    });
  }
});

// Delete Expense
app.delete('/expenses/:id', requireAuth, (req, res) => {
  try {
    const expenseId = parseInt(req.params.id);
    const userId = req.session.user.id;
    
    const expenseIndex = expenses.findIndex(e => e.id === expenseId && e.user_id === userId);
    
    if (expenseIndex === -1) {
      return res.json({ success: false, message: 'Expense not found' });
    }
    
    const deletedExpense = expenses.splice(expenseIndex, 1)[0];
    console.log('Expense deleted:', deletedExpense);
    
    res.json({ success: true, message: 'Expense deleted successfully' });
  } catch (error) {
    console.error('Error deleting expense:', error);
    res.json({ success: false, message: 'Error deleting expense' });
  }
});

// Groups Page
app.get('/groups', requireAuth, (req, res) => {
  const userGroups = groups.filter(g => g.members.includes(req.session.user.id));
  
  res.render('groups', {
    title: 'My Groups',
    user: req.session.user,
    groups: userGroups
  });
});

// Create Group
app.post('/groups/create', requireAuth, (req, res) => {
  try {
    const { name, description } = req.body;
    
    console.log('Creating group:', { name, description });
    
    // Validate group name
    if (!name || name.trim() === '') {
      return res.json({ 
        success: false, 
        message: 'Group name is required' 
      });
    }
    
    const group = {
      id: groups.length + 1,
      name: name.trim(),
      description: description ? description.trim() : 'No description',
      created_by: req.session.user.id,
      members: [req.session.user.id],
      created_at: new Date()
    };
    
    groups.push(group);
    console.log('Group created:', group);
    
    // Add notification with the group name
    const notification = {
      id: notifications.length + 1,
      user_id: req.session.user.id,
      message: `Created group: ${group.name}`,
      date: new Date()
    };
    notifications.push(notification);
    
    res.json({ 
      success: true, 
      message: 'Group created successfully', 
      groupId: group.id 
    });
  } catch (error) {
    console.error('Error creating group:', error);
    res.json({ success: false, message: 'Error creating group' });
  }
});

// Group Details Page
app.get('/groups/:id', requireAuth, (req, res) => {
  const groupId = parseInt(req.params.id);
  const group = groups.find(g => g.id === groupId);
  
  if (!group) {
    return res.status(404).send('Group not found');
  }
  
  // Check if user is member of the group
  if (!group.members.includes(req.session.user.id)) {
    return res.status(403).send('Access denied');
  }
  
  // Get shared expenses for this group
  const groupExpenses = sharedExpenses.filter(se => se.group_id === groupId);
  
  res.render('group-details', {
    title: group.name,
    user: req.session.user,
    group: group,
    members: users.filter(u => group.members.includes(u.id)),
    expenses: groupExpenses,
    balances: {}
  });
});

// Add Member to Group
app.post('/groups/:id/add-member', requireAuth, (req, res) => {
  try {
    const groupId = parseInt(req.params.id);
    const { username } = req.body;
    
    const group = groups.find(g => g.id === groupId);
    if (!group) {
      return res.json({ success: false, message: 'Group not found' });
    }
    
    // Check if user is member of the group
    if (!group.members.includes(req.session.user.id)) {
      return res.json({ success: false, message: 'Access denied' });
    }
    
    // Find user by username
    const newMember = users.find(u => u.username === username.trim());
    if (!newMember) {
      return res.json({ success: false, message: 'User not found' });
    }
    
    // Check if user is already a member
    if (group.members.includes(newMember.id)) {
      return res.json({ success: false, message: 'User is already a member of this group' });
    }
    
    // Add user to group
    group.members.push(newMember.id);
    
    // Create notification
    const notification = {
      id: notifications.length + 1,
      user_id: newMember.id,
      message: `Added to group: ${group.name}`,
      date: new Date()
    };
    notifications.push(notification);
    
    console.log(`${newMember.username} added to group ${group.name}`);
    
    res.json({ 
      success: true, 
      message: `${newMember.username} has been added to the group` 
    });
  } catch (error) {
    console.error('Error adding member:', error);
    res.json({ success: false, message: 'Error adding member' });
  }
});

// Add Shared Expense to Group
app.post('/groups/:id/expense', requireAuth, (req, res) => {
  try {
    const groupId = parseInt(req.params.id);
    const { amount, description, splitType, shares } = req.body;
    
    const group = groups.find(g => g.id === groupId);
    if (!group) {
      return res.json({ success: false, message: 'Group not found' });
    }
    
    // Create shared expense
    const sharedExpense = {
      id: sharedExpenses.length + 1,
      group_id: groupId,
      paid_by: req.session.user.id,
      amount: parseFloat(amount),
      description: description || 'Shared expense',
      split_type: splitType || 'equal',
      shares: shares || {},
      created_at: new Date(),
      date: new Date()
    };
    
    // Save the shared expense
    sharedExpenses.push(sharedExpense);
    console.log('Shared expense added:', sharedExpense);
    
    // Add notifications for group members
    group.members.forEach(memberId => {
      if (memberId !== req.session.user.id) {
        const notification = {
          id: notifications.length + 1,
          user_id: memberId,
          message: `New shared expense in ${group.name}: ${description} - ₹${amount}`,
          date: new Date()
        };
        notifications.push(notification);
      }
    });
    
    // Also add notification for the creator
    const creatorNotification = {
      id: notifications.length + 1,
      user_id: req.session.user.id,
      message: `Added shared expense in ${group.name}: ${description} - ₹${amount}`,
      date: new Date()
    };
    notifications.push(creatorNotification);
    
    res.json({ success: true, message: 'Shared expense added successfully' });
  } catch (error) {
    console.error('Error adding shared expense:', error);
    res.json({ success: false, message: 'Error adding shared expense' });
  }
});

// Delete Group
app.delete('/groups/:id', requireAuth, (req, res) => {
  try {
    const groupId = parseInt(req.params.id);
    const group = groups.find(g => g.id === groupId);
    
    if (!group) {
      return res.json({ success: false, message: 'Group not found' });
    }
    
    // Check if user is the creator of the group
    if (group.created_by !== req.session.user.id) {
      return res.json({ success: false, message: 'Only group creator can delete the group' });
    }
    
    // Remove group from array
    const groupIndex = groups.findIndex(g => g.id === groupId);
    const deletedGroup = groups.splice(groupIndex, 1)[0];
    
    // Remove shared expenses for this group
    sharedExpenses = sharedExpenses.filter(se => se.group_id !== groupId);
    
    // Add notification to group members
    group.members.forEach(memberId => {
      const notification = {
        id: notifications.length + 1,
        user_id: memberId,
        message: `Group "${group.name}" has been deleted`,
        date: new Date()
      };
      notifications.push(notification);
    });
    
    console.log('Group deleted:', deletedGroup);
    res.json({ success: true, message: 'Group deleted successfully' });
  } catch (error) {
    console.error('Error deleting group:', error);
    res.json({ success: false, message: 'Error deleting group' });
  }
});

// Notifications Page
app.get('/notifications', requireAuth, (req, res) => {
  const userNotifications = notifications.filter(n => n.user_id === req.session.user.id);
  
  res.render('notifications', {
    title: 'Notifications',
    user: req.session.user,
    notifications: userNotifications
  });
});

// Mark notification as read
app.post('/notifications/:id/read', requireAuth, (req, res) => {
  try {
    const notificationId = parseInt(req.params.id);
    const notification = notifications.find(n => n.id === notificationId && n.user_id === req.session.user.id);
    
    if (notification) {
      notification.read = true;
    }
    
    res.json({ success: true, message: 'Notification marked as read' });
  } catch (error) {
    res.json({ success: false, message: 'Error updating notification' });
  }
});

// Debug route to see all data
app.get('/debug-data', requireAuth, (req, res) => {
  const userExpenses = expenses.filter(e => e.user_id === req.session.user.id);
  const userGroups = groups.filter(g => g.members.includes(req.session.user.id));
  const userNotifications = notifications.filter(n => n.user_id === req.session.user.id);
  
  res.json({
    user: req.session.user,
    allUsers: users,
    allExpenses: expenses,
    userExpenses: userExpenses,
    allGroups: groups,
    userGroups: userGroups,
    allNotifications: notifications,
    userNotifications: userNotifications,
    counts: {
      totalUsers: users.length,
      totalExpenses: expenses.length,
      userExpensesCount: userExpenses.length,
      totalGroups: groups.length,
      userGroupsCount: userGroups.length,
      totalNotifications: notifications.length,
      userNotificationsCount: userNotifications.length
    }
  });
});

// API route to get expenses data (for potential charts)
app.get('/api/expenses', requireAuth, (req, res) => {
  const userExpenses = expenses.filter(e => e.user_id === req.session.user.id);
  
  const data = {
    expenses: userExpenses.filter(e => e.type === 'expense'),
    income: userExpenses.filter(e => e.type === 'income'),
    totalExpenses: userExpenses.filter(e => e.type === 'expense').reduce((sum, e) => sum + e.amount, 0),
    totalIncome: userExpenses.filter(e => e.type === 'income').reduce((sum, e) => sum + e.amount, 0)
  };
  
  res.json(data);
});

// AI Voice Assistant Routes
app.get('/ai-assistant', requireAuth, (req, res) => {
  res.render('ai-assistant', {
    title: 'AI Voice Assistant',
    user: req.session.user
  });
});

// Process voice command from AI assistant
app.post('/api/ai/process-command', requireAuth, async (req, res) => {
  try {
    const { command } = req.body;
    
    if (!command || command.trim() === '') {
      return res.json({ 
        success: false, 
        error: 'Please provide a command' 
      });
    }
    
    console.log(`AI Command from ${req.session.user.username}:`, command);
    
    // Process the command with AI
    const aiResponse = await processAICommand(command, req.session.user.id);
    
    if (!aiResponse.success) {
      return res.json(aiResponse);
    }
    
    // Execute the action based on AI response
    let actionResult = { success: false, message: 'Action not recognized' };
    
    switch (aiResponse.action) {
      case 'ADD_EXPENSE':
        actionResult = handleAddExpense(req.session.user.id, aiResponse.params);
        break;
      case 'CREATE_GROUP':
        actionResult = handleCreateGroup(req.session.user.id, aiResponse.params);
        break;
      case 'ADD_GROUP_MEMBER':
        actionResult = handleAddGroupMember(aiResponse.params);
        break;
      case 'ADD_SHARED_EXPENSE':
        actionResult = handleAddSharedExpense(req.session.user.id, aiResponse.params);
        break;
      case 'NONE':
        return res.json({ 
          success: false, 
          message: aiResponse.message || 'I could not understand that command' 
        });
      default:
        actionResult = { success: false, message: `Unknown action: ${aiResponse.action}` };
    }
    
    res.json({
      success: actionResult.success,
      message: actionResult.message || aiResponse.confirmation,
      actionResult: actionResult
    });
    
  } catch (error) {
    console.error('AI Command Error:', error);
    res.json({ 
      success: false, 
      error: 'Error processing command: ' + error.message 
    });
  }
});

// Helper function to handle ADD_EXPENSE
function handleAddExpense(userId, params) {
  try {
    const expense = {
      id: expenses.length + 1,
      user_id: userId,
      amount: parseFloat(params.amount),
      description: params.description || 'AI Added Expense',
      category: params.category || 'General',
      type: params.type || 'expense',
      date: new Date()
    };
    
    expenses.push(expense);
    
    // Add notification
    const notification = {
      id: notifications.length + 1,
      user_id: userId,
      message: `AI added ${params.type}: ${params.description} - ₹${params.amount}`,
      date: new Date()
    };
    notifications.push(notification);
    
    return { 
      success: true, 
      message: `Expense added: ₹${params.amount} for ${params.description}` 
    };
  } catch (error) {
    return { success: false, message: 'Error adding expense: ' + error.message };
  }
}

// Helper function to handle CREATE_GROUP
function handleCreateGroup(userId, params) {
  try {
    const group = {
      id: groups.length + 1,
      name: params.name,
      description: params.description || 'No description',
      created_by: userId,
      members: [userId],
      created_at: new Date()
    };
    
    groups.push(group);
    
    // Add members if provided
    if (params.members && Array.isArray(params.members)) {
      params.members.forEach(memberName => {
        const member = users.find(u => u.username === memberName);
        if (member && !group.members.includes(member.id)) {
          group.members.push(member.id);
        }
      });
    }
    
    // Add notification
    const notification = {
      id: notifications.length + 1,
      user_id: userId,
      message: `AI created group: ${params.name}`,
      date: new Date()
    };
    notifications.push(notification);
    
    return { 
      success: true, 
      message: `Group created: ${params.name}` 
    };
  } catch (error) {
    return { success: false, message: 'Error creating group: ' + error.message };
  }
}

// Helper function to handle ADD_GROUP_MEMBER
function handleAddGroupMember(params) {
  try {
    const group = groups.find(g => g.id === params.groupId);
    const member = users.find(u => u.username === params.username);
    
    if (!group) return { success: false, message: 'Group not found' };
    if (!member) return { success: false, message: 'User not found' };
    if (group.members.includes(member.id)) {
      return { success: false, message: 'User is already a member' };
    }
    
    group.members.push(member.id);
    
    return { 
      success: true, 
      message: `${member.username} added to ${group.name}` 
    };
  } catch (error) {
    return { success: false, message: 'Error adding member: ' + error.message };
  }
}

// Helper function to handle ADD_SHARED_EXPENSE
function handleAddSharedExpense(userId, params) {
  try {
    const sharedExpense = {
      id: sharedExpenses.length + 1,
      group_id: params.groupId,
      paid_by: userId,
      amount: parseFloat(params.amount),
      description: params.description || 'Shared expense',
      split_type: params.split_type || 'equal',
      shares: params.shares || {},
      created_at: new Date(),
      date: new Date()
    };
    
    sharedExpenses.push(sharedExpense);
    
    return { 
      success: true, 
      message: `Shared expense added: ₹${params.amount}` 
    };
  } catch (error) {
    return { success: false, message: 'Error adding shared expense: ' + error.message };
  }
}

// Simple 404 handler
app.use((req, res) => {
  res.status(404).send(`
    <!DOCTYPE html>
    <html>
    <head>
        <title>Page Not Found - SplitEase</title>
        <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.1.3/dist/css/bootstrap.min.css" rel="stylesheet">
    </head>
    <body class="bg-light">
        <div class="container text-center mt-5">
            <div style="font-size: 4rem;">💰</div>
            <h1 class="display-4 text-primary">SplitEase</h1>
            <h2 class="display-1">404</h2>
            <p class="lead">Page not found</p>
            <a href="/" class="btn btn-primary">Go Home</a>
        </div>
    </body>
    </html>
  `);
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).send(`
    <!DOCTYPE html>
    <html>
    <head>
        <title>Server Error - SplitEase</title>
        <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.1.3/dist/css/bootstrap.min.css" rel="stylesheet">
    </head>
    <body class="bg-light">
        <div class="container text-center mt-5">
            <div style="font-size: 4rem;">⚠️</div>
            <h1 class="display-4 text-danger">SplitEase</h1>
            <h2 class="display-1">500</h2>
            <p class="lead">Server Error</p>
            <p class="text-muted">Something went wrong on our end.</p>
            <a href="/" class="btn btn-primary">Go Home</a>
        </div>
    </body>
    </html>
  `);
});

// Start server
app.listen(PORT, () => {
  console.log(`✅ SplitEase running on http://localhost:${PORT}`);
  console.log('🎯 Features available:');
  console.log('   📊 Dashboard with financial overview');
  console.log('   💰 Expense and income tracking');
  console.log('   👥 Group creation and management');
  console.log('   🔔 Notification system');
  console.log('   🐛 Debug data at: http://localhost:3000/debug-data (after login)');
  console.log('');
  console.log('🚀 Ready to use! Visit http://localhost:3000 to get started.');
});