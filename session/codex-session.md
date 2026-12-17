# Codex session · Bakery orders and production

17 December 2026 · 32 user prompts

This transcript includes the conversation and progress updates through the request to export the session. Raw tool logs are omitted. File links point to the repository.

---

## Exchange 1

### User

I’m studying this project and need to complete the tasks in `TASK.md`. Please read `README.md`, `TASK.md`, and `SPEC.md`, then explain the application architecture, its main parts, and how they work together. Also explain what I need to do for the tasks. Don’t change any files yet. Explain everything simply and use simply English.

### Codex update

I’ll read the three documents, then check the code so I can explain how the app works and what each task asks you to do. I’ll leave all files unchanged.

### Codex

I’ve read `README.md`, `TASK.md`, `SPEC.md`, and reviewed the application source code, database structure, and Playwright configuration.

**No files have been changed.**

#### 1. What is this application?

Imagine a bakery that receives orders from customers.

A customer orders:
- 5 croissants
- 2 baguettes
- 1 chocolate cake

The bakery has two separate systems:

- **Orders service** — manages customer orders.
- **Production service** — tells bakers what they need to bake.

When a customer confirms an order, the production service receives information about it and creates production orders.

However, this does not happen immediately. There is a small delay.

This is called **asynchronous processing**, and it is the most important concept in this homework.

There is no frontend or browser. You will be testing APIs and databases using Playwright and TypeScript.

---

#### 2. Application architecture

The project uses a small microservice architecture.

A microservice is an independent application responsible for a specific part of the business.

```text
                    Playwright Tests
                     /           \
                    /             \
                   ▼               ▼
          ┌────────────────┐  ┌──────────────────┐
          │ Orders Service │  │Production Service│
          │ localhost:3200 │  │ localhost:3201   │
          └───────┬────────┘  └────────┬─────────┘
                  │                    │
                  ▼                    ▼
          ┌────────────────┐  ┌──────────────────┐
          │   orders_db    │  │  production_db   │
          │                │  │                  │
          │ Customers      │  │ Received messages│
          │ Products       │  │ Production orders│
          │ Orders         │  │                  │
          │ Event queue    │  │                  │
          └───────┬────────┘  └──────────────────┘
                  │                    ▲
                  ▼                    │
            Dispatcher ─── HTTP ───────┘
```

Both databases run inside the same PostgreSQL server, but they are separate databases.

##### Technologies used

| Technology | Purpose |
|---|---|
| TypeScript | Programming language |
| Node.js | Runs JavaScript applications |
| Express | Creates HTTP APIs |
| Zod | Validates incoming data |
| PostgreSQL | Stores application data |
| pg | Connects TypeScript to PostgreSQL |
| Docker Compose | Starts and manages the environment |
| Playwright | Runs automated tests |

You already have most of the tools you need in this project.

---

#### 3. Project structure

```text
artos-homework/
│
├── db/
│   ├── 01-orders.sql
│   ├── 02-production.sql
│   └── 03-demo-data.sql
│
├── services/
│   ├── orders/
│   │   ├── index.ts
│   │   ├── orders.ts
│   │   └── dispatcher.ts
│   │
│   ├── production/
│   │   ├── index.ts
│   │   └── events.ts
│   │
│   └── shared.ts
│
├── tests/
│   ├── support/
│   │   └── env.ts
│   └── example.spec.ts
│
├── docker-compose.yml
├── Dockerfile
├── package.json
├── playwright.config.ts
├── tsconfig.json
├── README.md
├── SPEC.md
└── TASK.md
```

##### What each file does

###### Database

| File | Responsibility |
|---|---|
| [01-orders.sql](../db/01-orders.sql) | Creates the orders database and tables |
| [02-production.sql](../db/02-production.sql) | Creates the production database and tables |
| [03-demo-data.sql](../db/03-demo-data.sql) | Adds existing demo data |

###### Orders service

| File | Responsibility |
|---|---|
| [index.ts](../services/orders/index.ts) | Defines API endpoints |
| [orders.ts](../services/orders/orders.ts) | Contains order business logic |
| [dispatcher.ts](../services/orders/dispatcher.ts) | Sends messages to production |

###### Production service

| File | Responsibility |
|---|---|
| [index.ts](../services/production/index.ts) | Defines API endpoints |
| [events.ts](../services/production/events.ts) | Processes incoming messages and plans production |

###### Testing

| File | Responsibility |
|---|---|
| [env.ts](../tests/support/env.ts) | Contains API URLs, database URLs and internal secret |
| [example.spec.ts](../tests/example.spec.ts) | Example API test |
| [playwright.config.ts](../playwright.config.ts) | Playwright configuration |

**You are allowed to read `services/` and `db/`, but you must not modify them.**

---

#### 4. How the Orders service works

The Orders service is available at:

`http://localhost:3200`

It is responsible for creating, confirming, cancelling and reading customer orders.

##### Order lifecycle

```text
                Create order
                     │
                     ▼
                  DRAFT
                 /     \
                /       \
          Confirm       Cancel
              │           │
              ▼           │
          CONFIRMED       │
              │           │
            Cancel        │
              │           │
              ▼           ▼
               CANCELLED
```

An order can have three statuses.

| Status | Meaning |
|---|---|
| `draft` | Customer has created an order |
| `confirmed` | Customer has confirmed the order |
| `cancelled` | Order has been cancelled |

##### Available endpoints

| Method | Endpoint | Purpose | Success |
|---|---|---|---|
| POST | `/orders` | Create an order | 201 |
| GET | `/orders/:id` | Get an order | 200 |
| POST | `/orders/:id/confirm` | Confirm an order | 200 |
| POST | `/orders/:id/cancel` | Cancel an order | 200 |

Possible errors:

| Status | Meaning |
|---|---|
| 400 | Invalid input |
| 404 | Order does not exist |
| 409 | Invalid order status transition |
| 422 | Unknown customer or unknown/inactive product |

For example, confirming an already confirmed order should return `409`.

---

#### 5. How the database works

There are two databases that you need to understand.

##### 5.1. Orders database — `orders_db`

```text
customer
    │
    ▼
customer_order
    │
    ▼
customer_order_item ────► product ────► product_category
```

| Table | What it stores |
|---|---|
| `customer` | Customer information |
| `product_category` | Product categories |
| `product` | Available bakery products |
| `customer_order` | Customer orders |
| `customer_order_item` | Individual lines of an order |
| `change_event` | Messages waiting to be sent to production |

###### Example

**customer_order**

| id | customer | status |
|---|---|---|
| 123 | John | confirmed |

**customer_order_item**

| id | order_id | product | quantity |
|---|---|---|---|
| 1 | 123 | Croissant | 5 |
| 2 | 123 | Baguette | 2 |
| 3 | 123 | Cake | 1 |

These are simplified examples. The application uses UUIDs as IDs.

One customer order can contain multiple order lines.

##### 5.2. Production database — `production_db`

| Table | What it stores |
|---|---|
| `received_message` | Messages received from the Orders service |
| `production_order` | Work that the bakery needs to complete |

For the previous example, production should create these records.

**production_order**

| order_id | order_item_id | product | quantity | status |
|---|---|---|---|---|
| 123 | 1 | Croissant | 5 | planned |
| 123 | 2 | Baguette | 2 | planned |
| 123 | 3 | Cake | 1 | planned |

Notice that one customer order creates three production orders.

This is one of the main business rules you need to test.

---

#### 6. How both services communicate

This is the most important part of the project.

The application uses a **message queue** implemented inside PostgreSQL.

A queue is like a list of tasks waiting to be processed.

##### Step 1. Create an order

```text
POST /orders
     │
     ▼
Order created with status "draft"
```

The order exists in `orders_db`.

Production should not receive anything yet.

##### Step 2. Confirm the order

```text
POST /orders/123/confirm
         │
         ▼
   Orders Service
         │
         ├── Update order status to confirmed
         │
         └── Insert a row into change_event
```

Both database operations happen inside one **transaction**.

A transaction means that both operations succeed together, or both are rolled back.

This helps prevent situations where an order is confirmed but its message is missing.

This architecture pattern is called the **Transactional Outbox Pattern**.

##### Step 3. Dispatcher sends the message

The [dispatcher.ts](../services/orders/dispatcher.ts) file contains a background process.

It regularly checks the `change_event` table, with a 500 ms pause between checks.

```text
change_event
     │
     ▼
 Dispatcher
     │
     ▼
POST /internal/events
     │
     ▼
Production Service
```

The message looks approximately like this:

```json
{
  "requestId": "unique-message-id",
  "items": [
    {
      "id": "order-id"
    }
  ]
}
```

Notice that the message contains the order ID. It does not contain the products, quantities or order status.

###### Queue statuses

| Status | Meaning |
|---|---|
| `pending` | Waiting to be sent |
| `sending` | Currently being sent |
| `sent` | Production accepted the message |
| `expired` | Delivery failed after repeated attempts |

If sending fails, the dispatcher tries again for about 30 seconds.

##### Step 4. Production accepts the message

Production returns:

```text
202 Accepted
```

It saves the incoming message in the `received_message` table and starts background processing.

**A `202` response means the message was accepted. Production planning may still be running.**

##### Step 5. Production reads the current order

Production asks the Orders service for the latest order information.

```text
Production Service
        │
        ▼
GET /internal/orders/123
        │
        ▼
  Orders Service
        │
        ▼
Current order information
```

Why does it do this?

Imagine that a customer confirms an order and immediately cancels it.

The confirmation message might arrive after the cancellation message.

By reading the latest order status, production can see that the order has already been cancelled.

##### Step 6. Production creates production orders

According to the specification, production should create one production order for every confirmed order line.

You can check the result using:

```http
GET /production-orders?orderId=123
```

The Production service runs at:

`http://localhost:3201`

---

#### 7. Why asynchronous testing is difficult

In a normal synchronous API test, you might do this:

```text
Send request
     ↓
Receive response
     ↓
Check result
```

Here, the situation is different.

```text
Time         Application

0.0 sec      Confirm order
0.1 sec      Receive HTTP 200
0.5 sec      Dispatcher sends message
0.6 sec      Production returns HTTP 202
2.0 sec      Production is still working
4.0 sec      Production orders appear
```

This is an illustrative timeline. Actual processing times can vary.

If your test checks production immediately after confirmation, it might fail even when the application works correctly.

This is called a **race condition**.

The result depends on which operation finishes first.

##### How should you handle it?

There are three common approaches.

| Approach | Problem or benefit |
|---|---|
| Fixed sleep of 5 seconds | Production might take longer |
| Fixed sleep of 15 seconds | Makes every test unnecessarily slow |
| Polling | Checks repeatedly until the expected result appears or time runs out |

I recommend learning Playwright's `expect.poll()` for this homework.

The concept is simple:

```text
Confirm order
      │
      ▼
Check production orders
      │
      ├── Correct result? ─── Yes ──► PASS
      │
      No
      │
      ▼
Is the deadline reached?
      │
      ├── Yes ──────────────────────► FAIL
      │
      No
      │
      └── Wait briefly and check again
```

The specification gives you a **15-second deadline** for confirmation and cancellation results, measured from the request.

This is a business requirement.

The application temporarily having different information in both services is called **eventual consistency**.

---

#### 8. Understanding the business rules

[SPEC.md](../SPEC.md) is your main source of expected behaviour.

You should use it to decide whether the application works correctly.

| Rule | Expected behaviour |
|---|---|
| 1 | Each confirmed order line creates exactly one matching production order |
| 2 | Draft orders never go to production |
| 3 | Cancelling a confirmed order cancels all its production orders |
| 4 | Confirmation and cancellation are reflected in production within 15 seconds |
| 5 | Receiving the same message again must not change production orders |
| 6 | The system must handle messages arriving in a different order |

##### What does rule 5 mean?

Imagine the dispatcher sends this message:

```text
requestId = ABC
orderId   = 123
```

Production receives it and creates three production orders.

Because of a network problem, the dispatcher sends the same message again.

```text
requestId = ABC
orderId   = 123
```

Expected result:

```text
First message  → 3 production orders
Second message → Still 3 production orders
Third message  → Still 3 production orders
```

This behaviour is called **idempotency**.

It is a very important concept in distributed systems and DevOps.

Without it, the bakery might bake the same order twice.

---

#### 9. What exactly do you need to do?

There are four main deliverables in [TASK.md](../TASK.md).

##### Task 1. Write `AGENTS.md` first

Because you are using Codex, the assignment allows you to use `AGENTS.md` instead of `CLAUDE.md`.

You already have personal instructions for how you want me to teach you. The homework also requires project-specific instructions saved in the repository.

You need to create this file **before writing tests**.

Think of it as a testing agreement between you and the AI agent.

Consider including rules about:

- How to create test data.
- How to isolate parallel tests.
- Which database operations are allowed.
- How to wait for asynchronous operations.
- How to handle timeouts.
- Which files must remain unchanged.
- How to report application bugs.
- How to structure reusable test helpers.

The interviewers will check its Git history.

They want to see how you improve your instructions when the agent makes mistakes.

**Every rule should be something you understand and can explain.**

---

##### Task 2. Build 3–4 automated tests

They want a small, reliable test suite.

You do not need to cover every endpoint.

###### My recommended scenarios

| Priority | Scenario | Rules |
|---|---|---|
| P0 | Confirm an order containing multiple product lines | 1, 4 |
| P0 | Cancel a confirmed order with existing production orders | 3, 4 |
| P0 | Send the same message twice | 5 |
| P1 | Verify that a draft order is never sent to production | 2 |

These are my recommendations. You can choose a different combination and explain your reasoning.

###### Test 1. Confirm a multi-line order

Think about checking:

- Number of production orders.
- Product IDs.
- Quantities.
- Order item IDs.
- Production statuses.
- Processing time.

A useful question to consider:

> What happens if the same product appears twice in different order lines?

The specification says one production order per **order line**. That is an important detail.

###### Test 2. Cancel a confirmed order

The important part is to first verify that production orders actually exist.

Otherwise, you could accidentally write a test that passes because there are no production orders to check.

Ask yourself:

> How can I prove that every previously planned production order was cancelled?

###### Test 3. Duplicate message

You need to understand the difference between:

- `orderId` — identifies a customer order.
- `requestId` — identifies a message.

You can find the original message ID in `change_event`.

The main challenge is proving that production has finished processing the repeated message before checking that nothing changed.

Otherwise, your test could pass too early.

###### Test 4. Draft order

A draft should never be sent to production.

This is an example of a **negative asynchronous test**.

It is more difficult because you are checking that something does not happen.

An immediate empty response is weak evidence. Think about how the `change_event` table could help you verify this rule.

---

#### 10. The three main skills they are evaluating

The homework explicitly mentions these three skills.

##### 10.1. Preparing test data in a database

There are no API endpoints for creating customers, categories or products.

You must prepare these records directly in PostgreSQL.

| Entity | How to create it |
|---|---|
| Customer | SQL |
| Product category | SQL |
| Product | SQL |
| Customer order | API |
| Confirm order | API |
| Cancel order | API |
| Production order | Created automatically by the application |

###### Why can't you create orders directly with SQL?

Because you would skip application business logic and the message queue.

You would no longer be testing the complete business flow.

A typical test preparation process looks like this:

```text
Create customer ────────────────┐
                                │
Create category                 │
       │                        │
       ▼                        │
Create products                 │
       │                        │
       └───────────┬────────────┘
                   ▼
           Create order via API
                   │
                   ▼
             Execute test
```

The `pg` library is already installed for database communication.

##### 10.2. Running tests in parallel

Your [playwright.config.ts](../playwright.config.ts) already contains:

```typescript
fullyParallel: true,
workers: 4,
retries: 0,
timeout: 60_000,
```

This is a good starting configuration.

| Setting | Meaning |
|---|---|
| `fullyParallel: true` | Tests in the same file can run in parallel |
| `workers: 4` | Up to four test workers |
| `retries: 0` | Failed tests are not automatically repeated |
| `timeout: 60_000` | Each test has a general timeout of 60 seconds |

The general test timeout is separate from the 15-second business requirement.

###### What can go wrong?

Imagine four tests creating the same customer.

```text
Worker 1 → Customer code TEST-001
Worker 2 → Customer code TEST-001
Worker 3 → Customer code TEST-001
Worker 4 → Customer code TEST-001
```

The database requires unique customer codes.

Three tests could fail because of duplicate values.

You need independent test data.

```text
Worker 1 → Customer A → Order A
Worker 2 → Customer B → Order B
Worker 3 → Customer C → Order C
Worker 4 → Customer D → Order D
```

Look at Node.js `randomUUID()` as one possible way to achieve this.

Also remember that the database already contains demo data and may be used by other people.

Avoid:

- Hardcoded customer IDs.
- Reusing existing demo products.
- Checking the total number of records in a table.
- Deleting all database records.
- Depending on another test to run first.
- Using only a worker number for unique data.

Your tests must work repeatedly without resetting the database.

##### 10.3. Waiting for background processing

You need to understand the difference between these states.

| Observation | What it proves |
|---|---|
| HTTP `200` from confirmation | The order was confirmed |
| `change_event.status = sent` | Production accepted the message |
| HTTP `202` from production | The message was accepted |
| `received_message.processed_at` is populated | Processing finished, possibly with an error |
| Correct production orders exist | The expected business result was achieved |

For reliable tests, you need to choose the correct state to wait for.

If processing fails, your test report should help someone understand why.

For example, useful failure information could include:

- Order ID.
- Message ID.
- Expected production orders.
- Actual production orders.
- Last known processing status.
- Timeout duration.

This makes debugging much easier.

---

#### 11. Task 3. Write `DECISIONS.md`

This is approximately one page written in your own words.

You need to explain your engineering decisions.

| Section | What you should explain |
|---|---|
| Test data | How you create independent test data |
| Waiting | How you handle asynchronous operations |
| AGENTS.md | Which instructions were important and why |
| Trust | How you verified that your tests can detect bugs |
| Findings | What application bugs you discovered |
| Next | What you would improve with another day |

An important interview question could be:

> Your test is green. How do you know it would become red if the application was broken?

You should be able to answer that for every test.

They are evaluating your ability to think like a QA engineer, including how you review AI-generated work.

---

#### 12. Task 4. Include your AI session

You need to include your conversation with the AI agent inside a `session/` directory.

For example:

```text
session/
└── codex-session.md
```

The assignment mentions `/export` for Claude Code. Since you are using Codex, you can provide an equivalent conversation export or saved transcript.

They want to understand:

- What instructions you gave.
- What the AI suggested.
- What you accepted.
- What you rejected.
- How you corrected mistakes.
- How you made final decisions.

---

#### 13. Are there bugs in the application?

From reading [events.ts](../services/production/events.ts), I noticed two suspicious areas.

I have not executed the application, so these are **potential defects identified through code review**.

| Area | Potential problem | Business impact |
|---|---|---|
| Cancellation | Production appears to skip cancelled customer orders without cancelling existing production orders | Bakery may bake cancelled orders |
| Duplicate messages | Production appears to insert production orders again without checking whether the message was already processed | Bakery may bake orders multiple times |

These are good areas to investigate with automated tests.

The assignment explicitly says that if you discover a bug, you should keep the failing test and report the problem.

**Do not change the expected result to make the test green. Do not fix the application code.**

A reliable failing test can be a successful homework result.

---

#### 14. How I would organize the test architecture

Because this is an API project, I would avoid introducing Page Objects for browser interactions.

Instead, consider separating responsibilities like this:

```text
tests/
│
├── support/
│   ├── env.ts
│   ├── database/
│   ├── api/
│   └── fixtures/
│
└── orders-production.spec.ts
```

| Component | Responsibility |
|---|---|
| Database helpers | Prepare test data and read relevant database records |
| API clients | Communicate with the services |
| Fixtures | Provide independent test resources |
| Spec files | Describe business scenarios and assertions |

This is a possible structure, not a mandatory requirement.

For only four tests, keep the architecture simple. Create abstractions when they solve a real problem.

---

#### 15. How to run the project

According to [README.md](../README.md), you need Docker and Node.js 22 or newer.

| Command | Purpose |
|---|---|
| `npm install` | Install dependencies |
| `npm run up` | Build and start the application |
| `npm test` | Run Playwright tests |
| `npm run logs` | Follow application logs |
| `npm run type-check` | Check TypeScript types |
| `npm run down` | Stop containers and delete database data |

**Important:** `npm run down` deletes database data. Avoid using it between test runs when verifying test independence.

---

#### 16. Recommended plan for completing the homework

You have a time limit of 2–3 hours.

I would divide the work into these stages.

| Stage | Activity | Time |
|---|---|---:|
| 1 | Understand architecture and requirements | 20 min |
| 2 | Write and commit `AGENTS.md` | 15 min |
| 3 | Start environment and investigate APIs | 15 min |
| 4 | Prepare database helpers and test data | 25 min |
| 5 | Implement 3–4 business tests | 45 min |
| 6 | Verify parallel and repeated execution | 20 min |
| 7 | Write `DECISIONS.md` and save session | 20 min |
| | **Total** | **160 min** |

Remember to commit in small steps and work in your own repository copy.

Your final submission should include the Git history, either through your own repository link or a ZIP containing the hidden `.git` folder.

---

#### 17. What I want you to understand before writing code

Try answering these questions yourself:

1. Why should we create customers through SQL but orders through the API?
2. Why does HTTP `200` from confirmation not prove that production orders exist?
3. Why is a fixed timeout of five seconds unreliable?
4. How can four tests use the same database without affecting each other?
5. What is the difference between `orderId` and `requestId`?
6. How can a duplicate-message test accidentally pass before production processes the message?
7. Why might a failing automated test be a good result in this homework?

If you understand these seven questions, you understand most of the challenges in this project.

**My recommendation for our next step is to design `AGENTS.md` together before writing any test code.** You should decide the testing principles, and I can review your decisions, explain trade-offs, and help you identify missing rules.

---

## Exchange 2

### User

Please read `README.md`, `TASK.md`, and `SPEC.md`. Then draft a short, simple `AGENTS.md` with the main rules for testing this project. Show me the draft before saving it

### Codex update

I’ll reread the three files and turn the main testing rules into a short draft for your review.

### Codex

Here’s the proposed `AGENTS.md` for review.

```markdown
# Testing rules

- Use Playwright with TypeScript for API tests. Put tests in `tests/` and use `tests/support/env.ts` for connection settings.
- Write 3–4 tests for important rules in `SPEC.md`. Keep `services/` and `db/` unchanged.
- Create each test’s own customer, category, and active products in PostgreSQL. Use unique values on every run. Create, confirm, and cancel orders through the Orders API.
- Keep tests independent. Filter checks by the IDs created by that test. Run with four parallel workers and repeat against the same database. Leave demo data and other users’ records alone.
- Poll the Production API for the expected result. Start the 15-second deadline when sending the confirm or cancel request. A `202` response or a queue status of `sent` only proves that production accepted the message.
- For a duplicate delivery test, reuse the same `requestId`. Wait for the replay’s own `received_message` row to finish processing, then check that the production orders stayed the same.
- On timeout, report the order ID, the expected result, and the last result seen. Keep valid tests that expose bugs and explain the impact in `DECISIONS.md`.
```

---

## Exchange 3

### User

ok, lets prepare the data for the first test. Can you put the setup in a fixture and use `pg` to create a customer, a category, and two active products? I want each test run to have its own data. Return the customer and product IDs so I can use them to create an order through the API. Keep it simple and walk me through how it works.

### Codex

Do you want a full solution or hints?

I’d use a **test-scoped Playwright fixture**, so each test gets fresh data even when four workers run in parallel. The fixture would use `pg` to insert one customer, one category, and two active products in a single transaction. If an insert fails, PostgreSQL rolls back the setup.

Each setup would generate a fresh UUID suffix for the customer code, category name, and product SKUs. The fixture would return `{ customerId, productIds }` from the inserted rows. Your test would use those IDs in `POST /orders` and choose the quantities itself.

---

## Exchange 4

### User

full solution

### Codex update

I’ll add the fixture using the existing database settings and check that its types work with the Playwright setup.

### Codex update

The fixture passes TypeScript’s checks. The homework’s PostgreSQL container is already running on the configured port, so I’ll use it to check that four workers can create separate records and repeat the run without a reset.

### Codex

Added the `orderData` fixture in [tests/support/fixtures.ts](../tests/support/fixtures.ts). For your first test, import `test` and `expect` from that file and ask for `{ request, orderData }` in the test callback.

1. Playwright runs the fixture once per test that asks for it. It generates a fresh UUID suffix for the customer code, category name, and product SKUs so parallel workers and repeat runs use separate data.
2. The fixture uses `pg` to create one customer, one category, and two active products in a single transaction. If an insert fails, it rolls back the setup.
3. It closes the database connection and gives your test `{ customerId, productIds }`. Use `customerId` and the two product IDs in `POST /orders`. Your test chooses the quantities.

The fixture leaves its rows in the database, so repeat runs exercise the same database without a reset. TypeScript checks passed, and all eight temporary fixture checks passed against PostgreSQL using four workers and two repetitions.

---

## Exchange 5

### User

Okay, let’s do the first test. We already have the fixture, so use it to create an order with two products. Give them different quantities, like 2 and 5, and then confirm the order.

### Codex

Do you want a full solution or hints?

For this step, the test will use `orderData` to create an order with quantities `2` and `5`, check for `201 Created`, then confirm the returned order ID and check for `200 OK` and status `confirmed`.

---

## Exchange 6

### User

full

### Codex update

I’ll add the test using the fixture, with quantities `2` and `5`, and check the API responses for creation and confirmation.

### Codex

Added the first test in [orders-production.spec.ts](../tests/orders-production.spec.ts).

1. The fixture supplies a fresh customer and two products. The test creates a draft order with quantities `2` and `5` and checks for `201 Created`.
2. It confirms the order and checks for `200 OK` and status `confirmed`.
3. It polls Production for exactly two planned rows, each matching its order line, product, and quantity. The 15-second deadline starts when the confirm request is sent.

TypeScript checks passed. The test also passed twice with four parallel workers and no database reset between runs.

---

## Exchange 7

### User

Use Arrange, Act, and Assert in each test. Start each section with a short comment that explains what happens in that test. Leave a blank line between sections. Add this new rule to AGENTS.md file

### Codex update

I’ll add the rule to `AGENTS.md` and apply it to both existing tests.

### Codex

Added the Arrange, Act, and Assert rule to [AGENTS.md](../AGENTS.md). Both existing tests now start each section with a short, test-specific comment and leave a blank line between sections.

TypeScript checks passed, and both tests passed twice using four parallel workers.

---

## Exchange 8

### User

commit with message and push

### Codex update

I’ll check the pending changes and the push destination before committing.

### Codex

Committed `d7602e5` with the message `Use Arrange, Act, and Assert in tests`. The working tree is clean, and local `main` is one commit ahead of `origin/main`.

Automatic approval review blocked the push because it couldn’t verify the destination for the repository changes. Please confirm that I should push `d7602e5` to `main` in [darmungandr-coder/artos-homework](https://github.com/darmungandr-coder/artos-homework).

---

## Exchange 9

### User

do the second test. This time I want to check what happens when we cancel an order. Use the same fixture, create an order with two products, and confirm it. Wait until both production orders are `planned`, then cancel the order.Check that those same two production orders change to `cancelled` within 15 seconds of the cancel request.

### Codex

Do you want a full solution or hints?

The test will save the IDs of both `planned` production orders before cancelling. It will then check that those exact two IDs reach `cancelled` within 15 seconds of sending the cancel request.

---

## Exchange 10

### User

ашдд

### Codex update

I’m reading that as “fill it in.” I’ll add the cancellation test and run it against the local services.

### Codex

Added the cancellation test in [orders-production.spec.ts](../tests/orders-production.spec.ts#L51). It uses the existing fixture, confirms a two-product order, and saves the IDs of both `planned` production orders. After sending the cancel request, it gives those same two rows up to 15 seconds to become `cancelled`.

TypeScript checks passed. In a four-worker run, the confirmation test passed both times and the cancellation test exposed the same bug twice. The Orders API returned `200` with the order marked `cancelled`, but both production rows stayed `planned`. That means the bakery could still make products for a cancelled order. I kept the failing test.

---

## Exchange 11

### User

can you look at these two tests and see if we repeat anything that could go into a helper? Tell me what you’d move and what you’d keep in the tests. Let’s keep it simple. Dont change anzthing

### Codex update

I’ll compare the two tests and look for shared code that can move into a helper while keeping each scenario easy to read.

### Codex

Both tests read clearly. The cancellation test makes an important check by saving the two production IDs before cancelling, so it can prove that the same rows changed status.

**I’d move two small helpers into the same spec file.**

- `createDraftOrder` would send `POST /orders`, check for `201`, and return the draft. Keep the product IDs and quantities visible in each test by passing them in.
- `getProductionOrders` would fetch rows for one order ID, check for `200`, and return the rows. The cancellation test already has most of this helper.

**I’d keep the business logic in the tests.** In the first test, that’s confirming the order and checking that each production row matches its order line, product, and quantity. In the second, it’s waiting for both rows to be planned, saving their IDs, cancelling, and checking those same IDs. Keep the polling conditions and the 15-second deadline visible in each test so a reader can see exactly what starts the clock and what counts as success.

---

## Exchange 12

### User

add a short rule to `AGENTS.md`. If we use the same API call in more than one test, move it into a helper under `tests/support/`

### Codex update

I’ll add that rule to `AGENTS.md`.

### Codex

Added this rule to [AGENTS.md](../AGENTS.md#L16):

> If more than one test uses the same API call, move the call into a helper under `tests/support/`.

---

## Exchange 13

### User

can u rework test by following this rule?

### Codex

Do you want a full solution or hints?

I’d move the shared create-order, confirm-order, and read-production calls into `tests/support/`. I’d keep the deadlines and business assertions in each test, along with the cancel call since only one test uses it.

---

## Exchange 14

### User

full

### Codex update

I’ll extract the three shared API calls and keep the Arrange, Act, and Assert sections and deadlines visible in both tests.

### Codex

Moved the shared create-order, confirm-order, and read-production calls into [tests/support/orders-api.ts](../tests/support/orders-api.ts). Both tests still show their Arrange, Act, and Assert sections, deadlines, and business checks. The cancel call stays in the cancellation test because only that test uses it.

TypeScript checks passed. With four parallel workers, the confirmation test passed twice. The cancellation test reproduced the same bug twice: both production orders stayed `planned` after the 15-second deadline.

---

## Exchange 15

### User

vjůtn kexit hfpltkbv bú nfr rfr ldf hfzpsú cthdbcf7

### Codex

Да, я бы разделил API-хелперы по сервисам. Сейчас `orders-api.ts` обращается к двум сервисам, хотя по имени файла ожидаешь только Orders API.

- `tests/support/orders-api.ts` — `createDraftOrder` и `confirmOrder`.
- `tests/support/production-api.ts` — `getProductionOrders`.

Двух файлов с обычными функциями достаточно. Проверки, ожидание и 15-секундный дедлайн я бы оставил в самих тестах.

---

## Exchange 16

### User

lets switch back to english

### Codex

Sure, let’s continue in English. I’d put `createDraftOrder` and `confirmOrder` in `orders-api.ts`, and `getProductionOrders` in `production-api.ts`. The tests would still own the polling, deadlines, and business assertions.

---

## Exchange 17

### User

do it

### Codex update

I’ll split the helpers by service and update the test imports.

### Codex

Split the helpers by service. [orders-api.ts](../tests/support/orders-api.ts) handles creating and confirming orders. [production-api.ts](../tests/support/production-api.ts) fetches production orders. The polling, deadlines, and business checks stay in the tests.

TypeScript checks passed. With four workers, confirmation passed twice and cancellation reproduced the known bug twice: both production orders stayed `planned` after 15 seconds.

---

## Exchange 18

### User

read new rule

### Codex update

I’ll check the current `AGENTS.md` for the new rule.

### Codex

I read the new rule in [AGENTS.md](../AGENTS.md#L21). After adding or changing a test, I’ll run it and report whether it passed or failed.

---

## Exchange 19

### User

1

### Codex

What does “1” refer to? If you mean rule 1, I’ll give hints and guidance by default and ask before writing a full solution.

---

## Exchange 20

### User

let’s write the third test. I want to check what happens when Production gets the same message twice

### Codex

Do you want a full solution or hints?

For this test, we’ll confirm an order and save its production rows. Then we’ll resend the original message with the same `requestId`, wait for Production to finish handling that specific replay, and check that the rows are unchanged. Waiting for the replay matters because checking immediately could give us a false pass.

---

## Exchange 21

### User

full

### Codex update

I’ll add the duplicate-message test, then run it with four workers and show the result.

### Codex

Added the [duplicate-message test](../tests/orders-production.spec.ts#L98). It saves the original production row, resends the same `requestId`, and waits for the replay’s own database record to show processing is complete before comparing the rows.

```powershell
npm test -- orders-production.spec.ts --grep 'replaying the same message' --workers=4 --repeat-each=4
```

**Result: all four runs reproduced the bug.** Production created a second `planned` row for the same order line, so the bakery could make that item twice. I kept the failing test. `npm run type-check` passed.

---

## Exchange 22

### User

let’s write the last test. I want to check that a draft order never gets sent to Production

### Codex

Do you want a full solution or hints?

I’d create a draft and check two things using its order ID: there’s no entry in `change_event`, and Production returns no rows. The queue check matters because an immediate empty response from Production could also mean a message is still waiting to be processed.

---

## Exchange 23

### User

full

### Codex update

I’ll add the draft-order test and run it with four workers. It will check whether an event was queued, whether Production received a message, and whether any production rows were created.

### Codex

Added the [draft-order test](../tests/orders-production.spec.ts#L157). It creates an order, verifies it stays in `draft`, and checks that there’s no queue event, no message received by Production, and no production order. It checks the queue directly because an empty Production response alone could mean the message is still waiting.

```powershell
npm test -- orders-production.spec.ts --grep 'creating a draft order' --workers=4 --repeat-each=4
```

**Result:** All four runs passed without a database reset. `npm run type-check` also passed.

---

## Exchange 24

### User

Okay, now that we have all four tests, can you review them against TASK.md and SPEC.md? Check if we missed anything or if there are situations where our tests could pass even when something is broken. Explain what you find in simple terms. Don’t change anything yet.

### Codex update

I’ll compare the four tests with `TASK.md` and `SPEC.md`, then trace how the services handle each case to look for false passes. I’ll keep the review read-only.

### Codex

#### Review of all four tests

Overall, I think you have a good foundation for this homework. You demonstrate the three main skills the interviewers are looking for.

- Preparing independent database data.
- Running tests in parallel.
- Waiting for asynchronous operations.

You have also discovered two real application bugs.

However, I found several situations where a test could pass even when something is broken. These are called **false positives** or **false passes**.

I reviewed the source code without changing files or running tests.

##### 1. Coverage against SPEC.md

| Rule | Covered | Previous result |
|---|---|---|
| 1. One production order per order line | ✅ Yes | Passed |
| 2. Draft orders never reach Production | ✅ Yes | Passed |
| 3. Cancellation cancels all production orders | ✅ Yes | Failed – application bug |
| 4. Production finishes within 15 seconds | ✅ Yes | Part of tests 1 and 2 |
| 5. Duplicate messages must change nothing | ✅ Yes | Failed – application bug |
| 6. Messages can arrive out of order | ❌ No | Untested |

You cover five of the six business rules.

[TASK.md](../TASK.md) asks you to select 3–4 important tests, so missing rule 6 is acceptable. I would mention it in `DECISIONS.md` as future coverage.

---

#### 2. Test 1 — Confirming an order

[View test](../tests/orders-production.spec.ts#L12)

###### What is good

- Uses two different products and quantities.
- Checks HTTP responses.
- Checks the order status.
- Checks product IDs, quantities and order line IDs.
- Handles different response ordering.
- Starts the 15-second deadline before confirmation.

This is a strong business test.

###### 🟡 Potential problem — Same product on multiple lines

Currently, your test uses:

| Order line | Product | Quantity |
|---|---|---:|
| 1 | Croissant | 2 |
| 2 | Baguette | 5 |

Imagine that Production incorrectly groups order lines by product ID.

Your current test would still pass.

Consider this alternative:

| Order line | Product | Quantity |
|---|---|---:|
| 1 | Croissant | 2 |
| 2 | Croissant | 5 |

A broken application might create:

| Production order | Product | Quantity |
|---|---|---:|
| 1 | Croissant | 7 |

According to rule 1, there should be two separate production orders.

###### What I would improve

Consider adding a third line containing one of the existing products. This would cover both different products and repeated products within the same test.

###### 🟡 Potential problem — Late duplicates

Imagine the following sequence:

```text
1 second  → Production creates two correct rows.
2 seconds → Your test passes.
4 seconds → Production creates another duplicate row.
```

Your test would miss the duplicate.

This is a general limitation of checking asynchronous systems. Your separate duplicate-message test reduces this risk, although it covers a specific replay scenario.

I would consider this a lower priority improvement.

---

#### 3. Test 2 — Cancelling an order

[View test](../tests/orders-production.spec.ts#L53)

###### What is good

This is probably your strongest test.

You correctly:

1. Create an order.
2. Confirm it.
3. Wait for exactly two planned production orders.
4. Save their IDs.
5. Cancel the customer order.
6. Verify that the same production orders become cancelled.

Saving the original IDs is particularly important.

Imagine a broken application deletes the original production orders and creates two new cancelled ones. Your test would catch this.

###### 🟡 Potential problem — Checking only IDs and statuses

Currently, `readProductionStatuses()` keeps these fields:

- `id`
- `status`

Imagine the application changes quantities during cancellation.

| Field | Before | After |
|---|---|---|
| ID | 123 | 123 |
| Quantity | 5 | 100 |
| Status | planned | cancelled |

Your test would pass.

###### What I would improve

Save the complete production rows before cancellation and compare them afterwards, allowing only the status to change.

This is an additional integrity check. `SPEC.md` does not explicitly require every other field to remain unchanged during cancellation.

I would treat this as optional.

###### 🔴 Application bug discovered

The cancellation test previously failed consistently.

Looking at [events.ts](../services/production/events.ts#L46), Production skips orders whose status is different from `confirmed`.

Consequently, cancelled orders are skipped and existing production orders remain planned.

**Business impact:** The bakery may continue making products that customers have cancelled, wasting ingredients, money and employee time.

**Severity:** High.

---

#### 4. Test 3 — Duplicate message

[View test](../tests/orders-production.spec.ts#L103)

###### What is good

You correctly:

- Retrieve the original `requestId`.
- Save the original production rows.
- Send the same message again.
- Distinguish the original delivery from the repeated delivery.
- Wait for background processing.
- Compare complete production rows.

This demonstrates a good understanding of idempotency.

###### 🔴 Important false-pass risk — Failed background processing

This is the most important issue I found.

Look at [line 151](../tests/orders-production.spec.ts#L151).

Your test checks:

```typescript
.toMatchObject([{ processed: true }]);
```

Your database helper determines whether the message is processed using:

```sql
processed_at IS NOT NULL
```

However, according to [events.ts](../services/production/events.ts#L81), Production also fills `processed_at` when processing fails.

There are three possible results:

| Result | `processed_at` populated | Meaning |
|---|---|---|
| `processed` | Yes | Processing succeeded |
| `skipped` | Yes | Processing was skipped |
| `failed` | Yes | Processing failed |

Imagine this situation:

```text
Original production orders created
              ↓
Duplicate message received
              ↓
Production encounters an exception
              ↓
result = failed
processed_at = current time
              ↓
Production orders remain unchanged
              ↓
TEST PASSES ❌
```

Your test could incorrectly report that the application handles duplicate messages correctly when the application actually crashes during processing.

###### What I would improve

Check both:

- Background processing has finished.
- The processing result is not `failed`.

Then compare the production rows.

The specification allows a duplicate to have no business effect, so I would accept successful processing or an intentional skip.

###### 🟡 Potential stability problem — Multiple deliveries

The test assumes there is exactly one original delivery before manually sending the duplicate.

However, the specification explicitly says the dispatcher can send the same message multiple times.

If an automatic retry happens before your manual replay, the test could fail during preparation even when Production correctly handles duplicates.

A more robust approach would save all existing receipt IDs and then identify newly received deliveries.

###### 🔴 Application bug discovered

The previous four runs all created duplicate production orders.

Looking at [events.ts](../services/production/events.ts#L49), Production inserts new production rows whenever it processes a confirmed order, without checking whether the message has already been handled.

**Business impact:** The bakery could produce the same customer order multiple times.

**Severity:** High.

---

#### 5. Test 4 — Draft order

[View test](../tests/orders-production.spec.ts#L157)

###### What is good

You check three different places:

| Check | What it proves |
|---|---|
| `change_event` | The draft has no queued event |
| `received_message` | Production has received no message for the draft |
| Production API | No production orders exist for the draft |

Checking the queue is particularly valuable because Production processes messages asynchronously.

###### 🟡 Potential false-pass risk — Checking too early

The test runs all three checks immediately after creating the draft.

Imagine a future implementation introduces a delayed background process:

```text
0.0 sec → Create draft order
0.1 sec → Check database
0.2 sec → Test passes
2.0 sec → Background process sends draft to Production
```

Your test would miss this bug.

However, the current architecture writes queue events inside database transactions. Checking `change_event` immediately is reasonable for this implementation because the transaction has already finished when the API responds.

###### What I would improve

There are two possible approaches.

| Approach | Advantage | Disadvantage |
|---|---|---|
| Keep the current database checks | Fast and deterministic | Depends on the current architecture |
| Monitor for unexpected events over a limited period | Detects delayed sends within that period | Slower and still cannot prove something will never happen |

For this homework, **I would keep the current approach** and explain this limitation in `DECISIONS.md`.

Adding an arbitrary 15-second sleep would provide limited additional confidence. The specification's 15-second deadline applies to confirmation and cancellation.

---

#### 6. Test data and parallel execution

[View fixture](../tests/support/fixtures.ts)

###### What is good

- Test-scoped fixture.
- Unique UUIDs.
- Independent customer and product data.
- Parameterized SQL queries.
- Transaction with rollback.
- Database connection closed after setup.
- Orders created through the API.
- No dependency on demo data.
- No database reset between runs.

These decisions directly address the main requirements in `TASK.md`.

###### What could be improved

**Database connection timeout**

Your database message helpers have connection and query timeouts, while the fixture uses the default `pg` settings.

If PostgreSQL becomes unavailable, the fixture could take longer to fail and produce a less helpful error.

**Unused product data**

Tests 3 and 4 create two products but use only one.

This is a minor inefficiency. I would keep the shared fixture simple for a suite of four tests.

**Database growth**

Each execution creates additional records. This is acceptable for the homework because repeated execution without resetting the database is required.

For a long-running CI environment, I would consider a separate strategy for removing old test-owned data.

---

#### 7. Waiting and timeouts

Your deadline calculation is good.

You start measuring before sending the request and subtract the elapsed time before polling.

For example:

```text
Allowed time          15 seconds
Confirmation request   2 seconds
Remaining polling     13 seconds
```

This respects the business requirement.

###### Possible improvement — Failure diagnostics

Your current failure messages already include useful information such as order IDs and expected results.

When a timeout happens, additional information could help distinguish different problems.

| Database information | What it could explain |
|---|---|
| `change_event.status` | Whether the message was sent |
| `change_event.attempts` | Whether delivery was retried |
| `change_event.error` | Why delivery failed |
| `received_message.result` | Whether processing succeeded |
| `received_message.processed_at` | Whether processing finished |

This would make investigating failures easier and demonstrate your understanding of distributed systems.

---

#### 8. Compliance with TASK.md

| Requirement | Status |
|---|---|
| Write `AGENTS.md` before tests | ✅ Done |
| Improve agent instructions during development | ✅ Done |
| Build 3–4 business tests | ✅ Done |
| Create independent test data | ✅ Done |
| Use four parallel workers | ✅ Configured and exercised |
| Run without database cleanup | ✅ Done |
| Keep failing tests when bugs are discovered | ✅ Done |
| Avoid modifying `services/` and `db/` | ✅ Followed |
| Commit in small steps | ✅ In progress |
| Run all four business tests together repeatedly | 🟡 Still needs final verification |
| Write `DECISIONS.md` | ⬜ Pending |
| Include agent session | ⬜ Pending |
| Deliver repository or ZIP with Git history | ⬜ Pending |

One small detail: the original `example.spec.ts` still exists. Running `npm test` will discover five tests, including the supplied example. The four business tests satisfy the requested scope. Consider whether you want to keep the example in the final submission.

---

#### 9. What I would prioritize

Considering the homework's 2–3 hour time limit, I would prioritize these improvements.

| Priority | Improvement |
|---|---|
| **High** | Prevent the duplicate-message test from passing when processing fails |
| **High** | Run the complete business suite repeatedly with four workers |
| **Medium** | Cover repeated products on separate order lines |
| **Medium** | Handle existing message retries in the duplicate test |
| **Medium** | Improve timeout diagnostics |
| **Low** | Check complete production rows during cancellation |
| **Low** | Add database timeouts to the fixture |

##### 10. My release recommendation

Based on the previous test results, **I would not recommend releasing this application**.

| Defect | Business risk |
|---|---|
| Cancellation leaves production orders planned | Wasted ingredients and unnecessary work |
| Duplicate messages create duplicate production orders | Overproduction and financial loss |

Both defects directly affect the bakery's main business operations.

The biggest improvement I would make to the tests themselves is fixing the false-pass risk in the duplicate-message test. It is also a good example to discuss during your interview because it demonstrates how you reviewed AI-generated code and identified a weakness in it.

**No files were changed during this review.**

---

## Exchange 25

### User

tell me more about duplicates

### Codex

There are two different duplicate scenarios in this project. Both are important, but they test different business rules.

#### 1. Duplicate messages — Idempotency

This is what your third test currently checks.

Imagine a customer orders two croissants.

```text
Order ID:   123
Product:    Croissant
Quantity:   2
Request ID: ABC
```

The dispatcher sends the message to Production.

Production receives it and creates a production order for two croissants.

However, imagine that a network problem happens before the dispatcher receives the response.

```text
Orders Service                       Production Service
      │                                       │
      │──── Message ABC ─────────────────────►│
      │                                       │
      │                              Creates production order
      │                                       │
      │◄──────────── 202 Accepted ────── X ───│
      │                                       │
      │       Response lost                   │
      │                                       │
      │──── Message ABC again ───────────────►│
      │                                       │
```

The dispatcher cannot know whether Production received the first message, so it retries.

This is normal behaviour in distributed systems. It is called **at-least-once delivery**.

It means a message can be delivered one or more times.

Production must be prepared for this.

##### Expected behaviour

| Delivery | Request ID | Production orders | Total croissants |
|---|---|---:|---:|
| First | ABC | 1 | 2 |
| Second | ABC | 1 | 2 |
| Third | ABC | 1 | 2 |

##### Actual behaviour in this application

| Delivery | Request ID | Production orders | Total croissants |
|---|---|---:|---:|
| First | ABC | 1 | 2 |
| Second | ABC | 2 | 4 |

Your third test discovered exactly this problem.

**Idempotency means that processing the same request multiple times has the same business effect as processing it once.**

---

#### 2. Why do we need different IDs?

There are several IDs in this application, and understanding their differences is important.

| ID | Purpose |
|---|---|
| `orderId` | Identifies a customer order |
| `orderItemId` | Identifies a particular order line |
| `requestId` | Identifies a message |
| `received_message.id` | Identifies one delivery of a message |
| `production_order.id` | Identifies a production order |

Imagine Production receives the same message twice.

The `received_message` table should contain something like this:

| id | request_id | order_ids | result |
|---|---|---|---|
| 001 | ABC | 123 | processed |
| 002 | ABC | 123 | skipped |

Notice that:

- Both deliveries have the same `request_id`.
- Each delivery has its own `id`.
- Both deliveries refer to the same customer order.

This is perfectly acceptable. The specification allows Production to record repeated deliveries.

The `production_order` table should still contain only one row.

| id | order_id | product | quantity |
|---|---|---|---:|
| 101 | 123 | Croissant | 2 |

---

#### 3. Where is the application bug?

Look at [services/production/events.ts](../services/production/events.ts#L46).

The application checks the order status:

```typescript
if (order.status !== 'confirmed') return 'skipped';
```

Then it creates production orders for every item.

Each time the message arrives, Production effectively follows this logic:

```text
Receive message
      ↓
Get current customer order
      ↓
Is the order confirmed?
      ↓ Yes
Create production orders
```

There is no check for whether that message has already been processed successfully.

Consequently, the second delivery creates duplicate production orders.

A developer could address this using approaches such as:

- Tracking successfully processed request IDs.
- Enforcing appropriate database uniqueness constraints.
- Making production planning idempotent.
- Protecting against concurrent duplicate processing.

As QA engineers, our responsibility here is to demonstrate the incorrect behaviour and report its business impact.

---

#### 4. How our current test could give a false pass

This is the most interesting testing problem.

Look at [our duplicate test](../tests/orders-production.spec.ts#L145).

Currently, we wait for:

```typescript
.toMatchObject([{ processed: true }]);
```

Our SQL helper calculates `processed` using:

```sql
processed_at IS NOT NULL
```

However, Production also fills `processed_at` when an error happens.

Look at [events.ts, line 81](../services/production/events.ts#L81).

That means three different scenarios are possible.

###### Scenario A — Correct behaviour

```text
Duplicate received
       ↓
Recognized as duplicate
       ↓
result = skipped
       ↓
Production orders unchanged
       ↓
TEST PASSES ✅
```

###### Scenario B — Current application bug

```text
Duplicate received
       ↓
Another production order created
       ↓
result = processed
       ↓
Production orders changed
       ↓
TEST FAILS ✅
```

###### Scenario C — Hidden application bug

```text
Duplicate received
       ↓
Database exception
       ↓
result = failed
       ↓
Production orders unchanged
       ↓
TEST PASSES ❌
```

Scenario C is the problem.

We could incorrectly conclude that the application handles duplicates correctly because processing failed before it could create another production order.

##### What should we check?

| Condition | Expected |
|---|---|
| HTTP response | 202 |
| New message receipt exists | Yes |
| Background processing finished | Yes |
| Processing result | `processed` or `skipped` |
| Production order count | Unchanged |
| Production order IDs | Unchanged |
| Products and quantities | Unchanged |
| Production statuses | Unchanged |

Our current test already checks most of these conditions. The missing check is the processing result.

I would also separate waiting for completion from checking the result. If Production reports `failed`, the test should fail immediately with a clear error instead of waiting for the entire timeout.

---

#### 5. Another problem — Automatic retries

Our current test assumes Production receives exactly one message before we manually send the duplicate.

But imagine the dispatcher automatically retries because of a temporary network problem.

Before our test sends its duplicate, the database might already contain:

| id | request_id | result |
|---|---|---|
| 001 | ABC | processed |
| 002 | ABC | skipped |

Our current test expects exactly one original delivery.

It could fail during preparation even though the application handled the automatic retry correctly.

This is a **false failure**.

A more stable approach would be:

1. Find the original `requestId`.
2. Collect all existing receipt IDs for that message.
3. Save the original production orders.
4. Send the duplicate message.
5. Find newly created receipts.
6. Wait for the new processing to finish.
7. Check the processing result.
8. Compare production orders before and after.

This makes the test more tolerant of legitimate retries.

---

#### 6. Duplicate products — A different scenario

Now imagine a customer creates this order:

| Order line | Product ID | Product | Quantity |
|---|---|---|---:|
| 1 | A | Croissant | 2 |
| 2 | A | Croissant | 5 |
| 3 | B | Baguette | 3 |

The first two lines contain the same product.

According to rule 1 in `SPEC.md`:

> A confirmed order gets one production order per order line, with the same product and quantity.

Therefore, the expected result is:

| Production order | Order line | Product | Quantity |
|---|---|---|---:|
| 101 | 1 | Croissant | 2 |
| 102 | 2 | Croissant | 5 |
| 103 | 3 | Baguette | 3 |

A broken implementation might group products together:

| Production order | Product | Quantity |
|---|---|---:|
| 101 | Croissant | 7 |
| 102 | Baguette | 3 |

The total quantity is correct, but the application violates the specification.

Your current confirmation test would miss this situation because it uses two different products.

---

#### 7. What I would improve in our tests

| Test | Improvement | Priority |
|---|---|---|
| Confirmation | Add a repeated product on a separate order line | Medium |
| Duplicate message | Check that processing did not fail | High |
| Duplicate message | Support multiple existing message receipts | Medium |

We can make all three improvements while keeping the existing four tests.

**An interview question worth thinking about:**

> If a duplicate message causes a database exception, but the production orders stay unchanged, would you consider the application correct?

From the business perspective, the bakery avoided duplicate production. From the reliability perspective, the application failed to handle a normal delivery scenario. A strong QA engineer should be able to explain both sides.

---

## Exchange 26

### User

We could incorrectly conclude that the application handles duplicates correctly because processing failed before it could create another production order. 


how we can solve it, give me example of solution

### Codex

We can solve this by separating **waiting for processing to finish** from **checking whether processing succeeded**.

Currently, our test checks only:

```typescript
.toMatchObject([{ processed: true }]);
```

The problem is that `processed: true` can also mean processing finished with an error.

##### How I would improve it

###### Step 1. Wait for processing to finish

Continue using `expect.poll()` to wait until the duplicate message has a populated `processed_at` field.

Save the received message so we can inspect its result afterwards.

###### Step 2. Check the processing result

Our database helper already returns the `result` field, so we can use it directly.

For example, the assertion could look like this:

```typescript
expect(['processed', 'skipped']).toContain(message.result);
```

This accepts both successful processing and intentional skipping.

###### Step 3. Compare production orders

Keep our existing comparison between production orders before and after the duplicate message.

##### How the improved test would behave

| Processed | Result | Production orders | Test result |
|---|---|---|---|
| `true` | `skipped` | Unchanged | ✅ Pass |
| `true` | `processed` | Unchanged | ✅ Pass |
| `true` | `processed` | Duplicated | ❌ Fail |
| `true` | `failed` | Unchanged | ❌ Fail |
| `false` | `null` | Unchanged | ❌ Timeout |

##### Why separate these checks?

Imagine Production reports `failed` after two seconds.

If we include the successful result assertion inside `expect.poll()`, Playwright could continue polling until the 15-second timeout expires.

Since processing has already finished, waiting longer is unnecessary.

I prefer this flow:

```text
Wait for processing to finish
            ↓
Check processing result
            ↓
    Successful or skipped?
       /           \
     Yes            No
      ↓              ↓
Compare orders    Fail immediately
      ↓
Orders unchanged?
   /         \
 Yes          No
  ↓            ↓
 PASS         FAIL
```

This also makes debugging easier because we can distinguish a processing error from an idempotency bug.

**One important detail:** checking for `failed` is an additional reliability check. Rule 5 in `SPEC.md` explicitly requires unchanged business data, while the processing result helps us understand why the data remained unchanged.

No files changed.

---

## Exchange 27

### User

edit files and show solution

### Codex

Do you want a full solution or hints?

I’ll update the duplicate-message test to wait for processing to finish, check that the result is `processed` or `skipped`, and then compare production orders. I’ll also run the test and show you the changes and results.

---

## Exchange 28

### User

full

### Codex update

I’ll update the duplicate-message test so a failed replay stops the test immediately, then run it with four workers and show you the change.

### Codex

Updated the [duplicate-message test](../tests/orders-production.spec.ts#L145).

###### 1. Save the replay receipt and wait for completion

```typescript
let replayReceipts: Awaited<ReturnType<typeof getReceivedMessages>> = [];

await expect.poll(async () => {
  const messages = await getReceivedMessages(requestId);
  replayReceipts = messages.filter(message => message.id !== originalReceiptId);
  return replayReceipts;
}, {
  timeout: 15_000,
  message: `Replay of message ${requestId} for order ${orderId} should finish processing`,
}).toMatchObject([{ processed: true }]);
```

We now save the replay receipt outside the polling function so we can inspect it afterwards.

###### 2. Check the processing result

```typescript
expect(['processed', 'skipped'], `Replay of message ${requestId} for order ${orderId} should succeed or be skipped`)
  .toContain(replayReceipts[0].result);
```

If the result is `failed`, the test fails immediately after detecting completion.

###### 3. Compare production orders

```typescript
const rowsAfterReplay = await getProductionOrders(request, orderId, 5_000);

expect(rowsAfterReplay, `Production orders changed after replaying message ${requestId}`)
  .toEqual(originalRows);
```

This existing assertion continues to check the business requirement.

###### Test results

```powershell
npm test -- orders-production.spec.ts --grep 'replaying the same message' --workers=4 --repeat-each=4
```

| Check | Result |
|---|---|
| TypeScript compilation | ✅ Passed |
| Replay processing completed | ✅ Passed |
| Processing result accepted | ✅ Passed |
| Production orders unchanged | ❌ Failed |

**4 tests failed out of 4.** All reproduced the existing application bug.

The improved test now distinguishes between a background processing failure and an actual duplicate production order.

---

## Exchange 29

### User

let’s run the full test suite 10 times with 4 parallel workers

### Codex update

I’ll run the full suite 10 times with four workers against the same database, then check whether each test gives a consistent result.

### Codex update

Playwright found five tests, including the original 404 example, for 50 runs total. So far, only the cancellation and duplicate-message tests have failed.

### Codex

##### Full test suite results

Executed 10 times with 4 parallel workers, without resetting the database.

```powershell
npm test -- --workers=4 --repeat-each=10
```

| Test | Passed | Failed | Consistency |
|---|---:|---:|---|
| Unknown order returns 404 | 10 | 0 | ✅ 100% |
| Confirming an order | 10 | 0 | ✅ 100% |
| Cancelling an order | 0 | 10 | 🔴 100% |
| Duplicate message | 0 | 10 | 🔴 100% |
| Draft order | 10 | 0 | ✅ 100% |
| **Total** | **30** | **20** | **100%** |

**Duration:** 1 minute 18 seconds.

###### Findings

- **Cancellation:** All 10 runs reproduced the bug. Both production orders remained `planned` after 15 seconds.
- **Duplicate messages:** All 10 runs reproduced the bug. Production created an additional production order.
- **Test stability:** No inconsistent results, database conflicts or unexpected failures were observed.

###### Assessment against TASK.md

| Requirement | Result |
|---|---|
| Four parallel workers | ✅ Passed |
| Repeated execution without database cleanup | ✅ Passed |
| Independent test data | ✅ Passed |
| Consistent results | ✅ Passed |
| Detect existing application bugs | ✅ Passed |

**This is a good result for your homework.** All five tests produced consistent outcomes across ten executions, including the two tests that exposed application defects.

You can use these results as evidence of test stability in `DECISIONS.md`.

---

## Exchange 30

### User

I want to make sure we can trust our tests. Can you check if the passing tests would actually catch incorrect results? Temporarily simulate wrong production data in the test code, run the tests and verify that they fail for the right reasons. Restore all changes afterwards

### Codex update

I’ll capture the current files, inject wrong results into the passing tests one case at a time, and check each failure. Then I’ll restore the files byte for byte and rerun the passing tests.

### Codex update

All eight simulated faults triggered the expected assertions. I’ll remove the temporary test file, verify the original files’ checksums, and rerun the three passing tests.

### Codex

##### Results — All 8 simulated faults were detected ✅

I temporarily created copies of the passing tests and deliberately changed the data they received while keeping their expected results intact.

This technique is called **fault injection**. It helps verify that your assertions can detect incorrect behaviour.

###### 1. Confirmation test

| Simulated bug | Expected | Actual |
|---|---|---|
| Incorrect quantity (`999`) | Fail | ✅ Failed |
| Incorrect product ID | Fail | ✅ Failed |
| Missing production order | Fail | ✅ Failed |
| Extra production order | Fail | ✅ Failed |

For example, I temporarily introduced this incorrect quantity into the received data:

```typescript
if (rows.length === 2) rows[0].quantity = 999;
```

The test correctly detected the quantity mismatch after polling until its deadline.

###### 2. Draft order test

| Simulated bug | Expected | Actual |
|---|---|---|
| Draft creates a queue event | Fail | ✅ Failed |
| Production receives a draft message | Fail | ✅ Failed |
| Production creates a production order for a draft | Fail | ✅ Failed |

Each scenario failed at its corresponding assertion. This verifies that all three checks independently detect incorrect data.

###### 3. Unknown order test

| Simulated bug | Expected | Actual |
|---|---|---|
| API returns `200` instead of `404` | Fail | ✅ Failed |

###### Commands and results

**With simulated faults:**

```powershell
npm test -- temporary-faults.spec.ts --workers=4
```

**Result:** 8 failed as expected.

**After removing all temporary changes:**

```powershell
npm test -- --grep 'confirming an order|creating a draft order|an unknown order' --workers=4 --repeat-each=2
```

**Result:** 6 passed in 4.8 seconds.

##### Restoration

- ✅ Temporary test file removed.
- ✅ Original test file checksums verified.
- ✅ Existing uncommitted changes preserved.
- ✅ Application source code and database schema untouched.

The simulations modified received data in memory. Regular test runs created their usual database records.

##### What this proves for your homework

This gives you concrete evidence for the **Trust** section of `DECISIONS.md`.

You can explain in your own words that you deliberately introduced incorrect results, checked that each test failed for the expected reason, restored the original code, and verified that the tests passed again.

The experiment confirms that your assertions detect these eight specific faults. It doesn't guarantee detection of every possible application bug.

---

## Exchange 31

### User

how can i export this session

### Codex update

I’ll check which export options are available in Codex Desktop and how to save this conversation in the homework’s `session/` folder. I’ll use the OpenAI docs skill to verify the steps.

### Codex

Since you're using **Codex Desktop on Windows**, you can access the saved conversation file directly.

###### Option 1 — Export manually

1. Open this conversation in Codex.
2. Press **Ctrl + Alt + Shift + C** to copy the conversation path.
3. Open Windows File Explorer.
4. Paste the path into the address bar.
5. Copy the conversation file into your repository's `session/` folder.

I confirmed that your session files exist locally in:

```text
C:\Users\Gladk\.codex\sessions\2026\12\17\
```

[Official Codex keyboard shortcuts](https://learn.chatgpt.com/docs/reference/commands)

###### Option 2 — Let me export it for you (recommended)

I can prepare a readable Markdown transcript containing your prompts, my responses and the development process.

Your repository would contain:

```text
artos-homework/
├── session/
│   └── codex-session.md
├── AGENTS.md
├── DECISIONS.md
└── tests/
```

Markdown will be easier for your interviewers to read. Raw JSONL session files can also contain internal metadata and tool outputs, so review them before sharing.

I recommend exporting the conversation after we finish `DECISIONS.md`, so the interviewers can see the complete process.

---

## Exchange 32

### User

do it

### Codex update

I’ll export the conversation to `session/codex-session.md` and check that it includes the first request, your follow-ups, and the test results.
