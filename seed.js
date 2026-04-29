/**
 * Seed script — creates initial Admin user
 * Run: node seed.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('[Seed] Connected to MongoDB');

    const db = mongoose.connection.db;
    const users = db.collection('users');

    // Check if admin already exists
    const existing = await users.findOne({ role: 'Admin' });
    if (existing) {
      console.log(`[Seed] Admin already exists: ${existing.email}`);
      await mongoose.disconnect();
      process.exit(0);
    }

    const adminPass = await bcrypt.hash('Admin@1234', 10);
    await users.insertOne({
      name: 'PropCRM Admin',
      email: 'admin@propcrm.com',
      password: adminPass,
      role: 'Admin',
      phone: '03001234567',
      status: 'Active',
      passwordResetToken: null,
      passwordResetExpires: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    console.log('[Seed] ✅ Admin user created!');
    console.log('       Email   : admin@propcrm.com');
    console.log('       Password: Admin@1234');

    const agentPass = await bcrypt.hash('Agent@1234', 10);
    await users.insertOne({
      name: 'Demo Agent',
      email: 'agent@propcrm.com',
      password: agentPass,
      role: 'Agent',
      phone: '03009876543',
      status: 'Active',
      passwordResetToken: null,
      passwordResetExpires: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    console.log('[Seed] ✅ Demo Agent created!');
    console.log('       Email   : agent@propcrm.com');
    console.log('       Password: Agent@1234');

    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('[Seed] Error:', err.message);
    process.exit(1);
  }
}

seed();
