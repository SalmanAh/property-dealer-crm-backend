const express = require('express');
const router = express.Router();
const followUpController = require('../controllers/followUpController');
const { authenticate } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');

router.use(authenticate);

router.post('/', validate(schemas.createFollowUp), followUpController.createFollowUp);
router.get('/my', followUpController.getMyFollowUps);
router.get('/suggestions', followUpController.getSuggestions);
router.put('/:id/complete', followUpController.completeFollowUp);

module.exports = router;
