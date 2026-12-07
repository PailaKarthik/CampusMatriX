const { closePool } = require('../src/config/db');
const UserModel = require('../src/models/userModel');
const { accountInput } = require('../src/utils/accountInput');
const { hashPassword } = require('../src/utils/password');
const { readAdminPassword } = require('./read-admin-password');

async function bootstrap() {
  const [email, name, extra] = process.argv.slice(2);
  if (!email || !name || extra) throw new Error('Usage: npm run admin:bootstrap -- <email> "<full name>"');
  const input = accountInput({ email, name, password: await readAdminPassword() });
  const administrator = await UserModel.create({
    name: input.name,
    email: input.email,
    college: null,
    password_hash: await hashPassword(input.password),
    role: 'admin',
  }, { bootstrap: true });
  if (!administrator) throw new Error('An administrator already exists. Sign in as that account to manage creator access.');
  console.log('First administrator created. Sign in through Creator workspace.');
}

bootstrap().catch((error) => {
  if (error.code === '23505') console.error('This email already belongs to an account. Use admin:grant only after verifying ownership of that account.');
  else console.error(error.name === 'AbortError' ? 'Administrator setup cancelled.' : error.message);
  process.exitCode = 1;
}).finally(closePool);
