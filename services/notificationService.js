// notificationService.js - Socket.io real-time notifications
let io = null;

const init = (socketIO) => {
  io = socketIO;
};

const emit = (event, data) => {
  if (io) {
    io.emit(event, data);
  }
};

const emitToUser = (userId, event, data) => {
  if (io) {
    io.to(`user:${userId}`).emit(event, data);
  }
};

const notificationService = {
  init,
  newLead: (lead) => emit('lead:new', lead),
  leadAssigned: (agentId, lead) => emitToUser(agentId, 'lead:assigned', lead),
  leadUpdated: (lead) => emit('lead:updated', lead),
  statusChanged: (lead) => emit('lead:status_changed', lead),
  leadDeleted: (leadId) => emit('lead:deleted', { leadId }),
};

module.exports = notificationService;
