# AGENTS.md

## Project

- Read `README.md` and `TASK.md`. Use `SPEC.md` for expected behavior.
- Write Playwright tests in TypeScript under `tests/`. Do not change `services/` or `db/`.

## Test data

- Create your own customers, categories and products in the database.
- Create and change orders only through the Orders API.

## Checks

- Structure every test with Arrange, Act, and Assert sections. Start each section with a short comment that explains what it does in that test. Leave a blank line between sections.
- Check the HTTP status and the result in Production for the current order.
- Allow up to 15 seconds from the confirm or cancel request for Production to finish.
- Run tests repeatedly with 4 parallel workers without cleaning the database.
- If the app breaks a rule in `SPEC.md`, keep the failing test and report the bug.
