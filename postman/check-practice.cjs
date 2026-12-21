const fs=require('node:fs');
process.chdir(__dirname);
const collection=require('./collections/practice.postman_collection.json');
for(const item of collection.item){
  if(new URL(item.request.url).origin!=='http://127.0.0.1:4617') throw Error('Expected loopback');
}
process.env.PORT='4617';
const server=require('./mocks/auction/default.js');
server.once('listening',()=>{
  const {spawn}=require('node:child_process');
  const args=['collection','run','collections/practice.postman_collection.json',
    '--ignore-redirects','--no-report-events','--timeout-request','3000'];
  const windows=process.platform==='win32';
  const run=spawn(windows?'cmd.exe':'postman',windows?['/d','/c','postman.cmd',...args]:args,
    {env:{...process.env,NO_COLOR:'1',NO_PROXY:'127.0.0.1,localhost'}});
  let log='';
  run.stdout.on('data',chunk=>{log+=chunk;process.stdout.write(chunk)});
  run.stderr.pipe(process.stderr);
  run.on('error',err=>{console.error(err);process.exitCode=1;server.close()});
  run.on('close',code=>{
    server.close();
    process.exitCode=code??1;
    fs.writeFileSync('../evidence/practice.txt',new Date().toISOString()+' Synthetic only\n'+log+'\nExit code '+process.exitCode+'\n');
  });
});
