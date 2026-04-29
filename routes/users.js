const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { authenticate, adminOnly } = require('../middleware/auth');
const { roleBasedLimiter } = require('../middleware/rateLimit');

router.use(authenticate, roleBasedLimiter);

router.get('/', adminOnly, userController.getUsers);
router.get('/agents', adminOnly, userController.getAgents);
router.get('/:id', userController.getUserById);
router.put('/:id', userController.updateUser);
router.delete('/:id', adminOnly, userController.deleteUser);

module.exports = router;
