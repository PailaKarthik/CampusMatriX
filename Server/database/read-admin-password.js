const { createInterface } = require('node:readline/promises');
const { Writable } = require('node:stream');

async function readAdminPassword() {
  if (process.env.CAMPUS_ADMIN_PASSWORD) {
    const password = process.env.CAMPUS_ADMIN_PASSWORD;
    delete process.env.CAMPUS_ADMIN_PASSWORD;
    return password;
  }
  if (!process.stdin.isTTY) throw new Error('Run this command in an interactive terminal to enter the password securely.');
  const discard = new Writable({ write(_chunk, _encoding, callback) { callback(); } });
  const prompt = createInterface({ input: process.stdin, output: discard, terminal: true, historySize: 0 });
  const controller = new AbortController();
  prompt.once('SIGINT', () => controller.abort());
  async function ask(label) {
    process.stdout.write(label);
    try {
      return await prompt.question('', { signal: controller.signal });
    } finally {
      process.stdout.write('\n');
    }
  }
  try {
    const password = await ask('Admin password: ');
    if (password !== await ask('Confirm admin password: ')) throw new Error('Passwords do not match.');
    return password;
  } finally {
    prompt.close();
    process.stdin.pause();
    process.stdin.unref?.();
  }
}

module.exports = { readAdminPassword };
