const test = require('node:test');
const assert = require('node:assert/strict');
const app = require('./app');
test('home and health work', async (t) => {
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const home = await fetch(base + '/');
  assert.equal(home.status, 200); assert.match(await home.text(), /Northstar/);
  const health = await fetch(base + '/health');
  assert.equal(health.status, 200); assert.equal((await health.json()).status, 'ok');
});
