const Joi = require('joi');

const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body, { abortEarly: false });
  if (error) {
    const details = {};
    error.details.forEach((d) => {
      const key = d.path.join('.');
      details[key] = d.message;
    });
    return res.status(400).json({ error: 'Validation failed', details });
  }
  next();
};

const schemas = {
  signup: Joi.object({
    name: Joi.string().min(2).max(100).required(),
    email: Joi.string().email().required(),
    password: Joi.string()
      .min(8)
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/)
      .required()
      .messages({
        'string.pattern.base': 'Password must have uppercase, lowercase, number, and special character',
      }),
    role: Joi.string().valid('Admin', 'Agent').default('Agent'),
    phone: Joi.string().optional().allow(''),
  }),

  login: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required(),
  }),

  createLead: Joi.object({
    name: Joi.string().min(2).max(100).required(),
    email: Joi.string().email().required(),
    phone: Joi.string().required(),
    propertyInterest: Joi.string().required(),
    budget: Joi.number().positive().required(),
    notes: Joi.string().optional().allow(''),
    status: Joi.string().valid('New', 'Assigned', 'In Progress', 'Closed').default('New'),
    assignedTo: Joi.string().optional().allow(null, ''),
    source: Joi.string().valid('Facebook Ads', 'Walk-in', 'Website', 'Other').default('Other'),
  }),

  updateLead: Joi.object({
    name: Joi.string().min(2).max(100).optional(),
    email: Joi.string().email().optional(),
    phone: Joi.string().optional(),
    propertyInterest: Joi.string().optional(),
    budget: Joi.number().positive().optional(),
    notes: Joi.string().optional().allow(''),
    status: Joi.string().valid('New', 'Assigned', 'In Progress', 'Closed').optional(),
    assignedTo: Joi.string().optional().allow(null, ''),
    source: Joi.string().valid('Facebook Ads', 'Walk-in', 'Website', 'Other').optional(),
  }),

  assignLead: Joi.object({
    agentId: Joi.string().required(),
  }),

  createFollowUp: Joi.object({
    leadId: Joi.string().required(),
    scheduledDate: Joi.date().min('now').required(),
    notes: Joi.string().optional().allow(''),
  }),

  addNote: Joi.object({
    notes: Joi.string().min(1).required(),
  }),

  requestPasswordReset: Joi.object({
    email: Joi.string().email().required(),
  }),

  resetPassword: Joi.object({
    token: Joi.string().required(),
    password: Joi.string()
      .min(8)
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/)
      .required()
      .messages({
        'string.pattern.base': 'Password must have uppercase, lowercase, number, and special character',
      }),
  }),
};

module.exports = { validate, schemas };
