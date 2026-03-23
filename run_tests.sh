#!/bin/bash

echo "=========================================="
echo "==> 1. Building and starting all containers"
echo "=========================================="
docker compose up --build -d --remove-orphans
echo

echo "=========================================="
echo "==> 2. Waiting 3 seconds for containers to be ready..."
echo "=========================================="
sleep 3
echo

# Job ID를 저장할 배열
NODE_JOBS=()
PYTHON_JOBS=()

echo "=========================================="
echo "==> 3. Sending Requests to Node Queue (6 items)"
echo "=========================================="
for i in {1..6}; do
  RESPONSE=$(curl -s -X POST http://localhost:3000/submit \
    -H 'Content-Type: application/json' \
    -d "{\"scriptName\": \"add.js\", \"args\": [\"15\", \"$i\"]}")
  JOB_ID=$(echo $RESPONSE | grep -o '"jobId":"[^"]*"' | cut -d'"' -f4)
  NODE_JOBS+=($JOB_ID)
  echo "  ✅ Job $JOB_ID submitted (add.js 15 + $i)"
done
echo

echo "=========================================="
echo "==> 4. Sending Requests to Python Queue (4 items)"
echo "=========================================="
for i in {1..4}; do
  RESPONSE=$(curl -s -X POST http://localhost:3000/submit \
    -H 'Content-Type: application/json' \
    -d "{\"scriptName\": \"hello.py\", \"args\": [\"PythonUser-$i\"]}")
  JOB_ID=$(echo $RESPONSE | grep -o '"jobId":"[^"]*"' | cut -d'"' -f4)
  PYTHON_JOBS+=($JOB_ID)
  echo "  ✅ Job $JOB_ID submitted (hello.py PythonUser-$i)"
done
echo

echo "=========================================="
echo "==> 5. Waiting 4 seconds for processing..."
echo "=========================================="
sleep 4
echo

echo "=========================================="
echo "==> 6. Polling Node Job Results"
echo "=========================================="
for JOB_ID in "${NODE_JOBS[@]}"; do
  RESULT=$(curl -s http://localhost:3000/result/$JOB_ID)
  echo "  [Job $JOB_ID] $RESULT"
done
echo

echo "=========================================="
echo "==> 7. Polling Python Job Results"
echo "=========================================="
for JOB_ID in "${PYTHON_JOBS[@]}"; do
  RESULT=$(curl -s http://localhost:3000/result/$JOB_ID)
  echo "  [Job $JOB_ID] $RESULT"
done
echo
