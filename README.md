# Request control

A small demo: every quote request from a website form lands in one list, the owner is notified, and if nobody has replied within two **working** hours the owner gets exactly one reminder.

This is a demo, not a product. It has no customers. The company, the people and the requests are invented, and nothing is sent to anyone: notifications are written to an on-screen log.

I built it with the help of an AI coding assistant (Claude). It wrote much of the code; the problem, the rules and the review are mine.

## Run it

Needs Node 24 or newer. No Docker, no accounts, no keys.

```sh
npm install
npm run dev     # http://localhost:3210
```

```sh
npm test
npm run typecheck
```

## Try the scenario

1. **Website form**: send a request. It appears in the list and a "New website request" notification is logged.
2. **Demo clock**: press "+2 working hours". The request is now marked as waiting and one reminder is logged.
3. Open the request and press **Mark as answered**. It leaves the waiting list, and its history shows every step.

## How it fits together

```
 browser ──HTTP──▶ server.ts ──▶ store.ts ──▶ SQLite
                      │             │
                   views.ts     reminder.ts ──▶ working-hours.ts
                   (HTML)       (the rule)      (what counts as time)
                      ▲
                   demo.ts  (movable clock, invented data)
```

## Decisions, and why

- **Working time is counted minute by minute.** Date arithmetic would be faster, but weekends, closing time and daylight saving would each need a special case. Here one condition covers all of them, and the count is capped at two weeks.
- **The reminder rule does not know about the database.** It is given functions for "list open requests", "mark as reminded" and "notify".
- **Mark first, notify second.** The mark is a conditional `UPDATE`, so two overlapping runs cannot send the same reminder twice. The price: if sending fails after the mark, that reminder is lost. The request stays on the waiting list.
- **"Answered" is one nullable timestamp**, not a status enum. The demo asks a single question about a request.
- **SQLite from Node's standard library, plain `node:http`, server-rendered HTML.** There are no runtime dependencies. Five screens do not need a framework.
- **The demo has its own clock.** Two working hours cannot pass during a walkthrough. The clock moves in five-minute ticks and runs the check at each one, as a scheduler would.

## Not done

- Real notifications (push, email or SMS) and retries when sending fails
- Sign-in and separate businesses
- A real scheduler: the check runs only when the demo clock moves
- Working hours per business, and public holidays
- Spam protection on the form
- Deployment
