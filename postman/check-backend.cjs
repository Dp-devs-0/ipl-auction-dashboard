const { once } = require('node:events');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
process.chdir(__dirname);

async function main() {
  const { createApp } = await import('../backend/dist/app.js');
  const file = 'collections/backend.postman_collection.json';
  for (const item of require('./' + file).item) {
    if (new URL(item.request.url).origin !== 'http://127.0.0.1:3000') throw Error('Expected loopback');
  }
  process.env.PORT = '4617';
  const mock = require('./mocks/auction/default.js');
  let api;
  try {
    await once(mock, 'listening');
    api = createApp().listen(3000, '127.0.0.1');
    await once(api, 'listening');
    const args = ['collection','run',file,'--ignore-redirects','--no-report-events','--timeout-request','6000'];
    const win = process.platform === 'win32';
    const child = spawn(win ? 'cmd.exe' : 'postman', win ? ['/d','/c','postman.cmd',...args] : args,
      { env: {...process.env, NO_COLOR:'1', NO_PROXY:'127.0.0.1,localhost'} });
    let log = '';
    child.stdout.setEncoding('utf8').on('data', chunk => { log += chunk; process.stdout.write(chunk); });
    child.stderr.pipe(process.stderr);
    const [code] = await once(child,'close');
    process.exitCode = code ?? 1;
    fs.writeFileSync('../evidence/backend.txt', new Date().toISOString() + ' Synthetic only\n' +
      log + '\nExit code ' + process.exitCode + '\n');
  } finally {
    api?.close();
    mock.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
