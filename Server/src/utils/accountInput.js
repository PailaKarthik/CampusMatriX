const { ValidationError } = require('../middleware/errorHandler');

function validatePassword(password) {
  if (typeof password !== 'string' || [...password].length < 15 || Buffer.byteLength(password) > 72) {
    throw new ValidationError('Use a password with at least 15 characters and at most 72 bytes.');
  }
}

function accountInput(input, { requireUniversity = false } = {}) {
  input = input ?? {};
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const college = typeof input.college === 'string' ? input.college.trim() : '';
  const { password } = input;
  if (!name || name.length > 255 || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError('Enter a name and a valid email address.');
  }
  if (college.length > 255 || (requireUniversity && !college)) {
    throw new ValidationError('Enter a university name of up to 255 characters.');
  }
  validatePassword(password);
  return { name, email, college: college || null, password };
}

module.exports = { accountInput, validatePassword };
