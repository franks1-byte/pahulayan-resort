# Pahulayan Beach Resort — Availability Calendar & Reservations

A website for a family beach resort near Cagayan de Oro. Guests can see real-time availability of cottages and rooms, get an exact price breakdown, and reserve with a 50% GCash downpayment.

**Live demo:** https://franks1-byte.github.io/pahulayan-resort/

## Features

- **Day tour or overnight** — different entrance fees, units and check-in rules.
- **Guest counter** — adults, kids 3–12, and senior/PWD (20% off entrance with ID).
- **Availability calendar** — each day is colored *Available / Few left / Full* for what you've chosen, with a dot on weekend and holiday (peak) dates. For overnight stays the whole stay is outlined, and a room is only free if it's free **every** night.
- **Cottages & rooms** — Nipa cottage, big kubo with grill, function pavilion, fan room, aircon room, family villa — each with capacity and "x of y free" for the chosen date.
- **Capacity check** — you can't reserve 14 guests in a 4-person room.
- **Add-ons** — grill + charcoal, videoke, kayak, extra mattress (per night).
- **Live price breakdown** — entrance per type, senior discount, unit rates with the +20% peak surcharge counted per night, add-ons, total, 50% downpayment and balance at the gate.
- **Reservation code** with clear next steps (send GCash, put the code in the message, show it at the gate).
- Rates tables, FAQ (food, rain policy, downpayment, parking) and contact footer.

## Design system

Three-layer tokens in `tokens.css` — sea, sand and coral primitives → semantic roles (brand, accent, success) → component tokens (calendar states, receipt, buttons). `style.css` uses only `var(--…)`. Animated wave respects `prefers-reduced-motion`.

## Run it

Open `index.html` or visit the live demo. Reservations are stored in the browser (localStorage); the next 60 days are pre-filled with sample bookings so availability looks real.

---
Made by John Francis
