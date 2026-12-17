# QA automation homework: orders and production

A small copy of one part of our system: a bakery takes orders in one service, and a second service
plans their production. The two talk through a queue in Postgres, so production always learns about
an order a little later.

- **[TASK.md](TASK.md)**: what we ask you to do
- **[SPEC.md](SPEC.md)**: how the system should behave

## Run it

You need Docker and Node.js 22 or newer. No browser is needed, there is no UI.

```bash
npm install
npm run up      # builds and starts Postgres and both services
npm test        # one example test
npm run logs    # follow the logs of both services
npm run down    # stops everything and deletes the data
```

| What | Where |
|---|---|
| `orders` service | http://localhost:3200 |
| `production` service | http://localhost:3201 |
| Postgres | `localhost:55432`, user `qa`, password `qa`, databases `orders_db` and `production_db` |

`tests/support/env.ts` has these addresses ready to use.

## Layout

```
db/          tables and demo data, loaded when Postgres starts for the first time
services/    the two services (TypeScript, Express, Zod)
tests/       your tests go here
```
