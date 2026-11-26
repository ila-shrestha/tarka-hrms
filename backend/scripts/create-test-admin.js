import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import bcrypt from 'bcryptjs';
import pool from '../src/config/db.js';

const rl = readline.createInterface({ input, output });

const ask = async (question) => {
  return (await rl.question(question)).trim();
};

const createTestAdmin = async () => {
  try {
    // 1. Collect organization and admin details
    const organizationName = await ask('Organization name: ');
    const organizationEmail = await ask('Organization email: ');
    const adminEmail = await ask('HR Admin email: ');
    const adminPassword = await ask('Temporary password: ');

    // 2. Validate inputs
    if (!organizationName || !organizationEmail || !adminEmail || !adminPassword) {
      throw new Error('All fields are required.');
    }

    if (adminPassword.length < 8) {
      throw new Error('Password must be at least 8 characters long.');
    }

    // 3. Hash the password
    const passwordHash = await bcrypt.hash(adminPassword, 12);

    // 4. Start a database transaction
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      // 5. Create organization
      const organizationResult = await client.query(
        `INSERT INTO organizations (name, email)
         VALUES ($1, $2)
         RETURNING id`,
        [organizationName, organizationEmail]
      );

      const organizationId = organizationResult.rows[0].id;

      // 6. Find the HR Admin role
      const roleResult = await client.query(`SELECT id FROM roles WHERE name = $1`, ['hr_admin']);

      if (roleResult.rows.length === 0) {
        throw new Error('HR Admin role not found.');
      }

      const roleId = roleResult.rows[0].id;

      // 7. Create HR Admin user
      await client.query(
        `INSERT INTO users (
          organization_id,
          role_id,
          email,
          password_hash
        )
        VALUES ($1, $2, $3, $4)`,
        [organizationId, roleId, adminEmail, passwordHash]
      );

      await client.query('COMMIT');

      console.log('\nOrganization and HR Admin created successfully!');
      console.log(`Organization: ${organizationName}`);
      console.log(`Admin email: ${adminEmail}`);
      console.log('You can now test the login API.');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('\nSetup failed:', error.message);
  } finally {
    rl.close();
    await pool.end();
  }
};

createTestAdmin();
