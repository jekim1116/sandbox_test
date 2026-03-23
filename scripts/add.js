const _ = require('lodash');
const axios = require('axios');
const dayjs = require('dayjs');

// 1. 기본 인자 계산 (기존 add.js 로직)
const args = process.argv.slice(2);
if (args.length < 2) {
    console.log("Usage: node add.js <num1> <num2>");
    process.exit(1);
}

const num1 = parseInt(args[0], 10);
const num2 = parseInt(args[1], 10);
console.log(`계산 결과: ${num1} + ${num2} = ${num1 + num2}`);

// 2. 웜풀 테스트 로직
//console.log('\n--- Node.js 웜풀(Warm Pool) 테스트 ---');
//console.log('Lodash.reverse:', _.reverse([1, 2, 3, 4, 5]));
//console.log('Day.js 현재시간:', dayjs().format());
//console.log('Axios 로드 성공:', typeof axios.get);
