const express = require('express');
const router = express.Router();
const leadController = require('../controllers/leadController');
const { authenticate, adminOnly } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');
const { roleBasedLimiter } = require('../middleware/rateLimit');

router.use(authenticate, roleBasedLimiter);

router.get('/', leadController.getLeads);
router.post('/', validate(schemas.createLead), leadController.createLead);
router.get('/:id', leadController.getLeadById);
router.put('/:id', validate(schemas.updateLead), leadController.updateLead);
router.delete('/:id', adminOnly, leadController.deleteLead);
router.post('/:id/assign', adminOnly, validate(schemas.assignLead), leadController.assignLead);
router.post('/:id/note', validate(schemas.addNote), leadController.addNote);
router.get('/:id/activity', leadController.getActivityTimeline);
router.get('/:id/whatsapp', leadController.getWhatsAppLink);

module.exports = router;
