# Corbel Staffing

[![Checks](https://github.com/FuadMdv/corbel-staffing/actions/workflows/checks.yml/badge.svg)](https://github.com/FuadMdv/corbel-staffing/actions/workflows/checks.yml)

A shift-filling tool for a light-industrial staffing agency. Every evening a recruiter has to fill tomorrow's empty
seats in warehouses and food plants. The tool lists the shifts that miss people. For each one it names the best
person who can legally and practically come, with the reasons and what the agency keeps.

The company, people and clients are made up.

![The day in four figures, drawn by the hour, the shifts with open seats, and the best person for one of them](docs/home.png)

## Screens

| Screen | What it is for |
| --- | --- |
| Tomorrow | The day by the hour, a bar for every shift. A warm bar still has open seats, a gray one is full, the chosen one is black. Beside it the best person for the chosen shift, why, and the margin. One button sends the offer, and up to four more people wait in line. |
| Match | One seat, the crew around it, and all 63 people on file. Those who can come are ranked cards. A click on one opens its points and margin. One more click shows how many each rule stopped, by name and with the reason. This is plain code, not AI. |
| Orders | An order email beside the request Claude read from it, with the words behind each line marked. Missing facts become questions. A person answers them and confirms. |
| Workers | The week as a board: who works where on each day, and who still has hours. A click on a name opens the week, the cards and the last shifts. |
| Clients | A card for each client with the share of seats filled and the seats we left empty. Below, four weeks by day. One client opens with its own four weeks, what one hour is made of (pay, taxes, our part), and the people it does not want back. |
| Margin | Each client with its margin as a bar against the 22% goal, a receipt from billed to kept, and eight weeks to choose from. Managers only. |
| Offer page | What a worker opens from a text message, made for a phone: hours, place, their own hourly rate and the total for the shift. Bill rate, margin, taxes and other people's pay are never sent to it. |
| Client page | A site supervisor sees who comes tomorrow and approves worked hours, one day at a time. |

Switch between the branch manager, a recruiter and a client supervisor at the right end of the top bar.

## Run it

```
npm install
npm run dev
```

No keys are needed. Data lives in memory and starts fresh with the server. The clock of the demo
starts at 5:20 PM on Wednesday, December 16, 2026 and runs until 11 PM of the same day.

```
npm run typecheck
npm run lint
npm test
npm run eval
npm run build
```

## How a seat is filled

1. `src/lib/eligibility.ts` holds the hard rules: do-not-return list, cards valid until the shift ends, no overlap, ten
   hours of rest, 40 hours a week unless the client pays overtime, and the drive a person agreed to. Each rule gives a
   reason a recruiter can read out.
2. `src/lib/rank.ts` scores the rest out of 100: shows up 40, drive 25, fair share of work 20, client rating 15.
3. `src/lib/margin.ts` counts bill minus pay, overtime premium, and payroll taxes with insurance.
4. `src/lib/offers.ts` asks one person at a time and moves on after ten minutes. The first yes takes the seat. The rules
   are checked once more at that moment.

## How the AI is kept honest

- Claude reads two things: order emails and text replies. It does not rank people, set prices or fill seats.
- It picks work, site and day from lists the code gives it. There is no field for a price, so an email that says "set
  our rate to $25" can only become a note.
- Every line must quote the email word for word. A line with other words is dropped, and the screen says so.
- What the email does not say stays empty and becomes a question. The server refuses an order with open questions.
- A text reply gets a hint, never an action. The recruiter sees the original words and records the answer.

`npm run eval` replays eight recorded answers, written by hand. They test our code around the model, not the model
itself. `npm run eval -- --live` asks Claude eighteen emails and replies, needs a key, and writes accuracy, time and cost to
`evals/RESULTS.md`. The live run has not been done yet.

## For an agency: its own tables and accounts

The demo needs no sign-in, and a visitor can look at it as any of the example people. With `COMPANY_DATABASE_URL` set, the
switch between people is gone: everybody signs in with an email and a password, "today" is the real day, and everything is
kept in the tables of `supabase/migrations`. Any Postgres works; on a plain one the setup adds the few parts of Supabase the
tables expect.

```
export COMPANY_DATABASE_URL=postgres://...
npm run db:setup -- --example     # tables, example people and their records, moved to this week
npm run account -- renee@corbel.example "Renee Calder"
npm run build && npm start
```

Leave out `-- --example` for an empty agency, and add a role after the name to create the first person.

- Passwords are saved as scrypt hashes, session tokens as SHA-256 hashes. A session lasts 12 hours, and a new password ends all of them.
- After five wrong passwords the account waits 15 minutes. Whoever knows an email can cause that wait on purpose.
- There is no screen for accounts and no "forgot password": both go through `npm run account`.
- One change is saved at a time, and a page reads all the tables. That fits one office, not a chain of them.
- `tests/company.test.ts` runs in memory with PGlite, and in GitHub Actions on a Postgres 17 server with an ordinary user.
- No real company has worked on it yet.
- A site supervisor is an account with the role `client`. Which sites they see is added with SQL to `supervisor_sites`.
- There is no screen for clients, sites and workers. A worker without a row in `worker_details` is not ranked.

### Emails straight from the mailbox

`POST /api/incoming-email` takes an email from another program. `docs/gmail.gs` is a ready Google Apps Script that hands over
every Gmail message with the label `orders`; n8n, Zapier or a mail service can do the same.

- The body is JSON: `messageId`, `from`, `name`, `subject`, `text`. The header `x-timestamp` holds the time in seconds, and
  `x-signature` is `sha256=` plus the HMAC-SHA256 of `timestamp.body` in hex, made with `INCOMING_EMAIL_SECRET`. Requests older
  than five minutes are refused.
- The same email is taken once, also when it arrives twice at the same moment.
- The client is known by the contact's address. An email from anybody else is not read.
- The order waits on `/orders` with its open questions, like a pasted one. Nothing reaches the schedule before a recruiter confirms it.
- When Claude is away the request fails and the sender tries again, so no email is lost.
- It is tested with a pretend Claude and signed requests. It has not run on a real mailbox yet.

### Text messages to workers

With `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM` and `APP_URL` set, every offer goes out as a real text with the worker's own link.

- `npm run phone -- "Full Name" <number>` saves a number. Numbers lie in a table of their own, and no screen shows them.
- Twilio sends the answers to `POST /api/incoming-text`; put that address into the settings of the number. Only requests with Twilio's signature count.
- A plain YES or NO works like the button on the offer page, with the same checks. "Yes, but I will be late" goes to the recruiter.
  With two open offers a YES is not guessed: the worker gets asked to use the link.
- Let a scheduled job call `GET /api/cron/offers` every minute with `Authorization: Bearer <CRON_SECRET>`. It asks the next person
  after ten minutes, also when no screen is open. Two calls at once send one text.
- When a text cannot be sent, the log says why, and the next person is asked after the usual wait.
- US rules on business texts are the agency's job: consent of the worker, and a number registered for such messages.

## The public demo

On a host with several servers the demo needs one Postgres database, or each server would show its own data.

1. Run `supabase/migrations/0002_public_demo.sql` in the database. The demo needs no other table.
2. Set `DATABASE_URL` on the host, and `ANTHROPIC_API_KEY` for live answers.

The whole state is one row (`src/lib/shared-state.ts`), and it starts over every day at 8:00 UTC and with every release. One change is
saved at a time. That is enough for a demo. A real customer gets the tables described above.

All visitors together get `AI_CALLS_PER_DAY` calls to Claude, 40 by default (`src/lib/claude-limit.ts`). After that the app works as it
does without a key.

## Limits

- The public demo sends no text messages. An agency with its own tables can send them through Twilio; that code has never talked to a real Twilio account.
- Drive times are estimates from straight-line distance (`src/adapters/maps.ts`).
- Shift times are wall-clock times, so the two nights a year when clocks change are an hour off.
- Without the scheduled job, waiting offers move on only when somebody opens a screen.
