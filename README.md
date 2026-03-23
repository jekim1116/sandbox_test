# 🏗️ My Sandbox Project

외부에서 들어온 스크립트 실행 요청을 **안전한 샌드박스(bubblewrap)** 내부에서 격리 실행하고, REST API로 결과를 반환하는 분산 처리 시스템입니다.

- **언어별 전용 워커 풀**: Node.js 워커 3개, Python 워커 2개로 분리 운영
- **웜풀(Warm Pool)**: 자주 쓰이는 라이브러리를 Docker 이미지에 사전 설치하여 즉시 사용 가능
- **bwrap 샌드박스**: 각 스크립트 실행 시 `bubblewrap`으로 파일시스템·네트워크·프로세스를 완전히 격리
- **결과 폴링 API**: `GET /result/:jobId`로 실행 결과를 REST API로 조회

---

## 디렉토리 구조

```
my-sandbox-project/
├── docker-compose.yml          # 전체 서비스 오케스트레이션
├── run_tests.sh                # 통합 테스트 (빌드 → 요청 → 결과 폴링)
│
├── api-server/                 # API 서버 (Express.js)
│   ├── Dockerfile
│   ├── package.json
│   └── index.js                # POST /submit, GET /result/:jobId
│
├── worker-server/              # 워커 서버 (BullMQ Worker)
│   ├── Dockerfile.node         # Node.js 전용 이미지
│   ├── Dockerfile.python       # Python 전용 이미지
│   ├── .dockerignore
│   ├── package.json
│   └── index.js                # bwrap 샌드박스 실행 로직
│
└── scripts/                    # 샌드박스에서 실행될 스크립트 파일들
    ├── add.js                  # Node.js 예제 (덧셈)
    └── hello.py                # Python 예제 (인사)
```

---

## 서비스 구성 (Docker Compose)

| 서비스 | Dockerfile | 역할 | 인스턴스 |
|---|---|---|---|
| `redis` | `redis:alpine` | 메시지 큐 (BullMQ 백엔드) | 1 |
| `api-server` | `api-server/Dockerfile` | HTTP API → 큐에 작업 등록 | 1 |
| `worker-node` | `worker-server/Dockerfile.node` | `queue:node` 처리 (bwrap) | **3** |
| `worker-python` | `worker-server/Dockerfile.python` | `queue:python` 처리 (bwrap) | **2** |

---

## 실행 흐름

```mermaid
sequenceDiagram
    participant User as 👤 사용자
    participant API as 🚀 API Server
    participant Redis as 📮 Redis
    participant WN as 🟢 Worker-Node (x3)
    participant WP as 🔵 Worker-Python (x2)

    User->>API: POST /submit { scriptName: "add.js", args: ["15","3"] }
    API->>API: 확장자 분석 (.js → queue:node)
    API->>Redis: queue:node에 Job 등록
    API-->>User: { jobId: "1", queue: "queue:node" }

    Redis->>WN: Job 전달 (경쟁적 소비)
    WN->>WN: bwrap 샌드박스에서 실행
    WN-->>Redis: 결과 저장

    User->>API: GET /result/1?queue=queue:node
    API->>Redis: Job 조회
    API-->>User: { state: "completed", result: "계산 결과: 15 + 3 = 18" }
```

---

## API 명세

### `POST /submit` — 스크립트 실행 요청

```bash
curl -X POST http://localhost:3000/submit \
  -H 'Content-Type: application/json' \
  -d '{"scriptName": "add.js", "args": ["15", "27"]}'
```

**응답:**
```json
{
  "message": "'add.js' 스크립트가 [queue:node] 대기열에 등록되었습니다!",
  "jobId": "1",
  "queue": "queue:node"
}
```

- `.js` 확장자 → `queue:node`로 자동 라우팅
- `.py` 확장자 → `queue:python`으로 자동 라우팅

### `GET /result/:jobId` — 실행 결과 조회

```bash
curl http://localhost:3000/result/1?queue=queue:node
```

**응답 (성공):**
```json
{ "jobId": "1", "state": "completed", "result": "계산 결과: 15 + 27 = 42\n" }
```

**응답 (처리 중):**
```json
{ "jobId": "1", "state": "active", "message": "아직 처리 중입니다..." }
```

**응답 (실패):**
```json
{ "jobId": "1", "state": "failed", "error": "Error: ..." }
```

> `?queue=` 파라미터로 큐를 특정하면 정확한 결과를 반환합니다. 생략 시 두 큐를 순차 검색합니다.

---

## 웜풀(Warm Pool)

Docker 이미지 빌드 시 자주 쓰이는 패키지를 사전 설치하여, 유저 스크립트가 설치 없이 즉시 사용할 수 있습니다.

| Dockerfile.node | Dockerfile.python |
|---|---|
| `lodash` — 유틸리티 | `numpy` — 수치 연산 |
| `axios` — HTTP 클라이언트 | `pandas` — 데이터 분석 |
| `dayjs` — 날짜/시간 | `requests` — HTTP 클라이언트 |
| `uuid` — UUID 생성 | `beautifulsoup4` — HTML 파싱 |

> Node.js 웜풀은 `--setenv NODE_PATH /app/node_modules`로 샌드박스 내에서 접근합니다.

---

## bwrap 샌드박스 설정

```
bwrap \
  --ro-bind / /                    # 호스트 파일시스템 읽기 전용 마운트
  --dev /dev                       # 디바이스 파일
  --tmpfs /tmp                     # 쓰기 가능 영역
  --unshare-all                    # 모든 네임스페이스 격리
  --uid 1000                       # 비특권 사용자
  --setenv NODE_PATH /app/node_modules
  --ro-bind <scriptDir> /tmp/scripts
  <interpreter> /tmp/scripts/<script> <args...>
```

---

## 분산 처리

```
                    ┌─────────────────┐
                    │  POST /submit   │
                    │   API Server    │
                    └────────┬────────┘
                 .js 확장자  │  .py 확장자
              ┌──────────────┴──────────────┐
              ▼                             ▼
     ┌────────────────┐            ┌────────────────┐
     │  queue:node    │            │  queue:python   │
     │    (Redis)     │            │    (Redis)      │
     └───┬────┬────┬──┘            └───┬────┬───────┘
         │    │    │                   │    │
         ▼    ▼    ▼                   ▼    ▼
       ┌───┐┌───┐┌───┐             ┌───┐┌───┐
       │ 1 ││ 2 ││ 3 │             │ 1 ││ 2 │
       └───┘└───┘└───┘             └───┘└───┘
       worker-node (x3)         worker-python (x2)
```

- BullMQ **경쟁적 소비(Competing Consumer)** 패턴 사용
- 워커 중 **가장 먼저 가져간 워커가 처리**
- 워커가 꺼져 있어도 Redis에 안전하게 보관 → 워커 시작 시 즉시 처리

---

## 실행 방법

```bash
# 전체 빌드 및 실행
docker compose up --build -d

# 통합 테스트 (빌드 → 요청 → API 결과 폴링)
bash run_tests.sh

# 워커 스케일 조정
docker compose up --scale worker-node=5 --scale worker-python=3 -d

# 종료
docker compose down
```
