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

No keys are needed. Data lives in memory and starts fresh with the server.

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
itself. `npm run eval -- --live` asks Claude and needs a key. The live run has not been done yet.

## The public demo

On a host with several servers the demo needs one Postgres database, or each server would show its own data.

1. Run `supabase/migrations/0002_public_demo.sql` in the database. The demo needs no other table.
2. Set `DATABASE_URL` on the host, and `ANTHROPIC_API_KEY` for live answers.

The whole state is one row (`src/lib/shared-state.ts`), and it starts over every day at 8:00 UTC and with every release. One change is
saved at a time. That is enough for a demo. A real customer gets the tables from the other migration files.

All visitors together get `AI_CALLS_PER_DAY` calls to Claude, 40 by default (`src/lib/claude-limit.ts`). After that the app works as it
does without a key.

## Limits

- Data access goes through `src/data/store.ts`. `supabase/migrations` has the agency's own
  tables with row level security, tested in PGlite, but the app does not use them yet.
- The person switch stands in for sign-in. Do not put real data behind it.
- No text message is sent. A phone service plugs in at `src/adapters/sms.ts`.
- Drive times are estimates from straight-line distance (`src/adapters/maps.ts`).
- The clock starts at 5:20 PM on Wednesday, December 16, 2026 and runs until 11 PM of the same day.
- Shift times are wall-clock times, so the two nights a year when clocks change are an hour off.
- Waiting offers move on when somebody opens a screen. A real installation needs a scheduled job for that.
