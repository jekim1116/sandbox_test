const path = require('path');
const { Worker } = require('bullmq');
const { spawn } = require('child_process');

const connection = { host: process.env.REDIS_HOST || 'localhost', port: 6379 };
const queueName = process.env.QUEUE_NAME || 'queue:python-basic';

console.log(`👷 [${queueName}] 워커 서버 대기 중...`);

const worker = new Worker(queueName, async job => {
  const { scriptName, args = [] } = job.data;
  console.log(`[Job ${job.id}] 폴더 마운트 스크립트 '${scriptName}' 실행 시작... Args:`, args);

  // 확장자를 통해 실행기 판별
  const ext = path.extname(scriptName).toLowerCase();
  let bin = 'python3';
  if (ext === '.js') bin = 'node';
  else if (ext === '.sh') bin = 'sh';

  return new Promise((resolve, reject) => {
    // Docker 환경에서는 /app/scripts 에 마운트됨
    const scriptDir = path.join(__dirname, 'scripts');

    // 🌟 bwrap 명령어 기본 세팅
    const bwrapArgs = [
      '--ro-bind', '/', '/',
      '--dev', '/dev',
      '--tmpfs', '/tmp',
      '--unshare-all',
      '--uid', '1000',
      '--setenv', 'NODE_PATH', '/app/node_modules', // 🌟 웜풀 패키지 경로 지정
      '--ro-bind', scriptDir, '/tmp/scripts' // scripts 마운트
    ];

    // 최종 실행 명령어 추가
    bwrapArgs.push(bin, `/tmp/scripts/${scriptName}`, ...args);

    const sandbox = spawn('bwrap', bwrapArgs);

    let output = '';
    let errorOutput = '';

    sandbox.stdout.on('data', (data) => { output += data.toString(); });
    sandbox.stderr.on('data', (data) => { errorOutput += data.toString(); });

    sandbox.on('close', (exitCode) => {
      if (exitCode === 0) {
        console.log(`[Job ${job.id}] 성공:\n${output}`);
        resolve(output);
      } else {
        console.log(`[Job ${job.id}] 에러:\n${errorOutput}`);
        reject(new Error(errorOutput));
      }
    });
  });
}, { connection });
