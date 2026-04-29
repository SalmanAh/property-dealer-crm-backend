const {
  formatActivityEntry,
  formatActivityEntries,
  formatTimestampISO,
  formatTimestampRelative,
  getActionDescription,
} = require('../services/activityTimelineService');

describe('Activity Timeline Service', () => {
  describe('formatActivityEntry', () => {
    it('should format a basic activity entry', () => {
      const activity = {
        _id: '123',
        action: 'created',
        description: 'Lead created by John',
        performedBy: { name: 'John Doe' },
        createdAt: new Date('2024-01-15T10:00:00Z'),
        details: {},
      };

      const formatted = formatActivityEntry(activity);

      expect(formatted).toHaveProperty('_id', '123');
      expect(formatted).toHaveProperty('action', 'created');
      expect(formatted).toHaveProperty('actor', 'John Doe');
      expect(formatted).toHaveProperty('icon', 'add_circle');
      expect(formatted).toHaveProperty('color', 'indigo');
    });

    it('should format status_changed with details', () => {
      const activity = {
        _id: '456',
        action: 'status_changed',
        performedBy: { name: 'Jane Smith' },
        createdAt: new Date(),
        details: { from: 'New', to: 'Assigned' },
      };

      const formatted = formatActivityEntry(activity);

      expect(formatted.description).toBe('Status changed from New to Assigned');
      expect(formatted.color).toBe('orange');
    });

    it('should format score_changed with details', () => {
      const activity = {
        _id: '789',
        action: 'score_changed',
        performedBy: { name: 'Admin' },
        createdAt: new Date(),
        details: { from: 'Low', to: 'High' },
      };

      const formatted = formatActivityEntry(activity);

      expect(formatted.description).toBe('Score changed from Low to High');
      expect(formatted.color).toBe('amber');
    });

    it('should format assigned action with agent name', () => {
      const activity = {
        _id: '101',
        action: 'assigned',
        performedBy: { name: 'Manager' },
        createdAt: new Date(),
        details: { agentName: 'Ahmed Khan' },
      };

      const formatted = formatActivityEntry(activity);

      expect(formatted.description).toBe('Lead assigned to Ahmed Khan');
      expect(formatted.icon).toBe('person_add');
    });

    it('should handle missing performedBy gracefully', () => {
      const activity = {
        _id: '202',
        action: 'updated',
        performedBy: null,
        createdAt: new Date(),
        details: {},
      };

      const formatted = formatActivityEntry(activity);

      expect(formatted.actor).toBe('Unknown');
    });
  });

  describe('formatActivityEntries', () => {
    it('should format multiple activity entries', () => {
      const activities = [
        {
          _id: '1',
          action: 'created',
          performedBy: { name: 'User1' },
          createdAt: new Date(),
          details: {},
        },
        {
          _id: '2',
          action: 'updated',
          performedBy: { name: 'User2' },
          createdAt: new Date(),
          details: {},
        },
      ];

      const formatted = formatActivityEntries(activities);

      expect(Array.isArray(formatted)).toBe(true);
      expect(formatted).toHaveLength(2);
      expect(formatted[0]._id).toBe('1');
      expect(formatted[1]._id).toBe('2');
    });

    it('should handle empty array', () => {
      const formatted = formatActivityEntries([]);

      expect(Array.isArray(formatted)).toBe(true);
      expect(formatted).toHaveLength(0);
    });
  });

  describe('formatTimestampISO', () => {
    it('should format date as ISO 8601', () => {
      const date = new Date('2024-01-15T10:30:45Z');
      const formatted = formatTimestampISO(date);

      expect(formatted).toBe('2024-01-15T10:30:45.000Z');
    });

    it('should handle string dates', () => {
      const formatted = formatTimestampISO('2024-01-15T10:30:45Z');

      expect(formatted).toMatch(/2024-01-15T10:30:45/);
    });
  });

  describe('formatTimestampRelative', () => {
    it('should format very recent timestamp as "just now"', () => {
      const now = new Date();
      const formatted = formatTimestampRelative(now);

      expect(formatted).toBe('just now');
    });

    it('should format timestamp from 5 minutes ago', () => {
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      const formatted = formatTimestampRelative(fiveMinutesAgo);

      expect(formatted).toMatch(/5 minutes ago/);
    });

    it('should format timestamp from 2 hours ago', () => {
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
      const formatted = formatTimestampRelative(twoHoursAgo);

      expect(formatted).toMatch(/2 hours ago/);
    });

    it('should format timestamp from 3 days ago', () => {
      const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
      const formatted = formatTimestampRelative(threeDaysAgo);

      expect(formatted).toMatch(/3 days ago/);
    });

    it('should format old timestamp as ISO', () => {
      const oldDate = new Date('2023-01-01T10:00:00Z');
      const formatted = formatTimestampRelative(oldDate);

      expect(formatted).toMatch(/2023-01-01/);
    });
  });

  describe('getActionDescription', () => {
    it('should return description for basic action', () => {
      const description = getActionDescription('created');

      expect(description).toBe('Lead created');
    });

    it('should return description for status_changed with details', () => {
      const description = getActionDescription('status_changed', {
        from: 'New',
        to: 'In Progress',
      });

      expect(description).toBe('Status changed from New to In Progress');
    });

    it('should return description for score_changed with details', () => {
      const description = getActionDescription('score_changed', {
        from: 'Medium',
        to: 'High',
      });

      expect(description).toBe('Score changed from Medium to High');
    });

    it('should return description for assigned with agent name', () => {
      const description = getActionDescription('assigned', {
        agentName: 'Sarah Johnson',
      });

      expect(description).toBe('Lead assigned to Sarah Johnson');
    });

    it('should return default description for unknown action', () => {
      const description = getActionDescription('unknown_action');

      expect(description).toBe('Unknown action');
    });
  });
});
