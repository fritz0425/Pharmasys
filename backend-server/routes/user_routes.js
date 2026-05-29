const express = require('express');
const router = express.Router();
const { requireAuth, requireRole } = require('../middleware/authMiddleware');
const usersController = require('../controllers/users');

router.get('/users', requireAuth, requireRole(['admin']), usersController.listUsers);
router.put('/users/:userId/role', requireAuth, requireRole(['admin']), usersController.updateUserRole);
router.put('/users/:userId/status', requireAuth, requireRole(['admin']), usersController.toggleUserStatus);

module.exports = router;
