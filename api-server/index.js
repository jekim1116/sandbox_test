const express = require('express');
const { Queue } = require('bullmq');

const app = express();
app.use(express.json());

const connection = { host: process.env.REDIS_HOST || 'localhost', port: 6379 };

// 언어별 큐 생성
const nodeQueue = new Queue('queue:node', { connection });
const pythonQueue = new Queue('queue:python', { connection });

app.post('/submit', async (req, res) => {
  const { scriptName, args = [] } = req.body;
  
  if (!scriptName) {
    return res.status(400).json({ error: "scriptName 파라미터가 필요합니다." });
  }

  // 확장자에 따른 큐 자동 선택
  let targetQueue;
  if (scriptName.endsWith('.js')) {
    targetQueue = nodeQueue;
  } else if (scriptName.endsWith('.py')) {
    targetQueue = pythonQueue;
  } else {
    return res.status(400).json({ error: "지원하지 않는 스크립트 확장자입니다." });
  }

  // 큐에 스크립트 실행 작업(Job) 등록
  const job = await targetQueue.add(`execute-script`, { scriptName, args });
  
  res.json({ message: `'${scriptName}' 스크립트가 [${targetQueue.name}] 대기열에 등록되었습니다!`, jobId: job.id, queue: targetQueue.name });
});

app.get('/result/:jobId', async (req, res) => {
  const { jobId } = req.params;
  const queueName = req.query.queue;

  // queue 파라미터가 있으면 해당 큐에서만 검색, 없으면 순차 검색
  let job;
  if (queueName === 'queue:node') {
    job = await nodeQueue.getJob(jobId);
  } else if (queueName === 'queue:python') {
    job = await pythonQueue.getJob(jobId);
  } else {
    job = await nodeQueue.getJob(jobId) || await pythonQueue.getJob(jobId);
  }

  if (!job) {
    return res.status(404).json({ error: "해당 Job을 찾을 수 없습니다.", jobId });
  }

  const state = await job.getState();

  if (state === 'completed') {
    res.json({ jobId, state, result: job.returnvalue });
  } else if (state === 'failed') {
    res.json({ jobId, state, error: job.failedReason });
  } else {
    res.json({ jobId, state, message: "아직 처리 중입니다..." });
  }
});

app.listen(3000, () => console.log('🚀 API 서버가 3000번 포트에서 실행 중입니다.'));
