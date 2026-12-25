# Decisions

**One set of shifts feeds every number.** The sample data is two months of shifts, booked with the app's own rules.
Hours, show-up rates, fill rates, margins and the payroll file are all counted from it, so two screens cannot disagree.
A test checks every booked seat against the rules.

**Late answers still count.** After ten minutes the next person is asked, but the first offer stays open. The seat goes
to whoever says yes first. Closing the first offer would lose people who were driving.

**The queue has no timer.** Send times are worked out from the offers themselves, so `advance` can run at any moment and
always gives the same result. A page view or a scheduled job can call it.

**The seat is guarded twice.** `take_seat` locks the seat row, and the database refuses to book one person for two
shifts that overlap. The memory store does the same checks in one step.

**The score does not include margin.** The recruiter sees the margin of the person they chose. If the ranking used it, cheaper
people would quietly get more work.

**Money sits in its own tables.** Row level security hides rows, not columns. With rates in `client_rates` and
`worker_pay_floors`, a client query cannot reach them by accident. A worker can read only their own row of
`worker_pay_floors`.

**A worker sees their own pay and nothing else about money.** The offer page shows the hourly rate, the total for the
shift and any overtime, all counted by `ownPay`. The client's bill rate, the margin, taxes and insurance, and other
people's pay never leave the server for a worker. A client gets no money figures at all. In the database `client_rates`
holds the bill rate beside the pay, so a worker asks `my_offer_pay`, which returns one number for their own offer.

**Recruiters see the margin of a fill, managers see the branch.** A recruiter needs the first to choose well. The Margin
screen, the margin of the day on the first screen and the payroll file are for managers.

**A text reply never fills a seat by itself.** The buttons on the worker's page are clear. Free text is not, so a person
records it.

**Breaks and week ends.** Shifts over six hours have a 30 minute unpaid break. A shift over Sunday midnight is
split between two work weeks, and the break counts where the middle of the shift is.

**The home is an ordinary dashboard.** A time line and rows of seats were tried and dropped, because people had to learn
them first. Figures, a table and columns are read at once. Short shifts come first and full ones open on a click.

**A no-show counts as an empty seat.** The charts show what the client got, not what was booked.
