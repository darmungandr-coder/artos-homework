# Your task

**You will work with an AI coding agent**, as we do every day. We assume Claude Code. The agent writes
most of the code. We look at how you direct it, and whether you can stand behind the result.

After you hand it in, we meet for about an hour and you walk us through your decisions.

## What to do

Read [README.md](README.md) and [SPEC.md](SPEC.md), then build a small test suite for the rules in the
spec. Three skills matter most here: **preparing test data in a database**, **running tests in
parallel**, and **waiting for work that happens in the background**.

### 1. Write `CLAUDE.md` first

Before the agent writes a test, write a `CLAUDE.md` in the repo root with the rules any agent needs to
write good tests here. Think about what an agent will get wrong if nobody tells it.

The agent may help you draft it, but every line should be a decision you can explain. When the agent
does something you didn't want, improve `CLAUDE.md`, not only the chat. We read its git history.

### 2. Build 3-4 tests

Pick the rules you think matter most. A few reliable tests beat many shallow ones.

The suite must:
- create its own test data,
- pass or fail the same way every time, with **4 parallel workers**,
- run again and again **without cleaning the database** in between.

If the system breaks a rule, the test should fail. That is a good result: keep the test and report
what you found.

### 3. Write `DECISIONS.md`

About one page, in your own words:
- **Test data:** how you create it, and why tests don't disturb each other.
- **Waiting:** how you wait for the background work, and what someone sees when it never finishes.
- **`CLAUDE.md`:** the rules that mattered most, and what led to them.
- **Trust:** how you know a passing test would catch a real bug, and where you overruled the agent.
- **Findings:** what is broken, how serious it is for the bakery, and whether you would release it.
- **Next:** what you would do with another day.

### 4. Include your agent session

Export the conversation (`/export` in Claude Code) into `session/`. It doesn't need to be tidy.

## Ground rules

- **Time limit: 2-3 hours.** Stop there and write down what is left.
- **Don't change `services/` or `db/`.** Reading them is fine, as it would be at work.
- Playwright with TypeScript is set up. You may change the test setup as you like.
- Prefer another agent? Use it, and name the rules file to match, for example `AGENTS.md`. You need
  your own access to the agent.
- **Work in your own copy.** Don't push here and don't open pull requests against this repo.
- Commit as you go, in small steps.
- **Deliver** a link to your own repo, or a zip of the folder **including the hidden `.git` folder**. You
  can leave out `node_modules/` and `test-results/`.

Something unclear, or the setup doesn't start? Write to us. That isn't a test.
