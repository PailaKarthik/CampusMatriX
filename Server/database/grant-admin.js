const { closePool } = require('../src/config/db');
const UserModel = require('../src/models/userModel');
const { validatePassword } = require('../src/utils/accountInput');
const { hashPassword } = require('../src/utils/password');
const { readAdminPassword } = require('./read-admin-password');

async function grant() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error('Usage: npm run admin:grant -- <existing-account-email>');
  const existing = await UserModel.getByEmail(email);
  if (!existing) throw new Error('No account matches that email.');
  if (existing.role === 'admin') {
    console.log('This account is already an administrator.');
    return;
  }
  const password = await readAdminPassword();
  validatePassword(password);
  const account = await UserModel.grantAdmin(email, await hashPassword(password));
  if (!account) throw new Error('No account matches that email.');
  console.log(account.role === 'admin'
    ? 'This account is already an administrator.'
    : 'Administrator access granted. Sign in again to start a new session.');
}

grant().catch((error) => {
  console.error(error.name === 'AbortError' ? 'Administrator setup cancelled.' : error.message);
  process.exitCode = 1;
}).finally(closePool);
