/**
 * seed-users.js — Development/demo seed script for creating demo accounts.
 *
 * Usage:
 *   node seed-users.js
 *
 * This script creates three demo accounts if they don't already exist:
 *   - Admin:       admin@demo.local       (role: ADMIN)
 *   - NGO:         ngo@demo.local         (role: NGO)
 *   - Contributor: contributor@demo.local (role: CONTRIBUTOR)
 *
 * Passwords are read from environment variables:
 *   DEMO_ADMIN_PASSWORD       (default: admin123)
 *   DEMO_NGO_PASSWORD         (default: ngo123)
 *   DEMO_CONTRIBUTOR_PASSWORD (default: contributor123)
 *
 * For production, use proper identity management instead.
 */

import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from './models/User.js';

dotenv.config();

const DEMO_ACCOUNTS = [
  {
    name: 'Demo Admin',
    email: 'admin@demo.local',
    password: process.env.DEMO_ADMIN_PASSWORD || 'admin123',
    role: 'ADMIN'
  },
  {
    name: 'Demo NGO',
    email: 'ngo@demo.local',
    password: process.env.DEMO_NGO_PASSWORD || 'ngo123',
    role: 'NGO'
  },
  {
    name: 'Demo Contributor',
    email: 'contributor@demo.local',
    password: process.env.DEMO_CONTRIBUTOR_PASSWORD || 'contributor123',
    role: 'CONTRIBUTOR'
  }
];

async function seedUsers() {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('ERROR: MONGO_URI environment variable is not set.');
    process.exit(1);
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 });
    console.log('Connected to MongoDB for seeding.');

    for (const account of DEMO_ACCOUNTS) {
      const existing = await User.findOne({ email: account.email });
      if (existing) {
        console.log(`  ✓ ${account.role} account already exists: ${account.email}`);
      } else {
        const user = new User({
          name: account.name,
          email: account.email,
          passwordHash: account.password, // Will be hashed by pre-save hook
          role: account.role
        });
        await user.save();
        console.log(`  ✓ Created ${account.role} account: ${account.email}`);
      }
    }

    console.log('\nDemo account seeding complete.');
    console.log('\nDemo Credentials:');
    console.log('  Admin:       admin@demo.local       / ' + (process.env.DEMO_ADMIN_PASSWORD || 'admin123'));
    console.log('  NGO:         ngo@demo.local         / ' + (process.env.DEMO_NGO_PASSWORD || 'ngo123'));
    console.log('  Contributor: contributor@demo.local / ' + (process.env.DEMO_CONTRIBUTOR_PASSWORD || 'contributor123'));
  } catch (error) {
    console.error('Seeding failed:', error.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

seedUsers();

