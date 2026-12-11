# JobFlow

**JobFlow** is a lightweight, mobile-friendly field-service management workspace built for independent HVAC and AC repair teams. It centralizes customer records, AC unit service histories, technician scheduling, itemized quoting, WhatsApp quote sharing, and Stripe online payments in a single interface.

- **Live App:** https://jobflow-app.balogunmoshood757.workers.dev/
- **Repository:** https://github.com/BM757/jobflow-app

---

## Problem & Solution

- **Problem:** Independent AC service teams often track customer requests, unit histories, technician schedules, quotes, and payment collection across disconnected notebooks, spreadsheets, and chat threads—leading to slow quote turnaround, missed servicing reminders, and delayed payments.
- **Solution:** JobFlow brings customer registries, AC unit tracking, job dispatch (`JOB-...`), multi-line-item quoting, one-tap WhatsApp quote sharing, and hosted Stripe Checkout links into one fast web workspace.

---

## Core Features

- **Operations Dashboard (Home)** : Tracks active jobs, collected revenue, and outstanding balances in real time.

- **Jobs & Quoting (Jobs)** : Creates and tracks jobs, builds itemized quotes, calculates owing balances, generates Stripe Checkout links, and shares quotes via WhatsApp (wa.me).

- **Customers & AC Units (Customers)** : Stores customer contact/address records alongside installed AC equipment details and service due dates.

- **Payments & Reconciliation (Money)** : Logs manual and Stripe payments, checks live Stripe Checkout session status, and updates remaining balances.

- **Business & Team Settings (More)** : Manages Stripe Connect account status (charges_enabled), business profile defaults, and technician rosters.

---

## Tech Stack & Architecture

- **Frontend:** Vanilla HTML5, CSS3, and JavaScript packaged as a single standalone file (`index.html`) and hosted on **Cloudflare Workers**.
- **Backend & Database:** **Supabase** (PostgreSQL database, PostgREST API, and Row Level Security).
- **Serverless Payments:** **Supabase Edge Functions** (`supabase/functions/stripe-actions/index.ts`) running on Deno/TypeScript.
- **Payments:** **Stripe API** (Stripe Connect onboarding/status checks and hosted Stripe Checkout sessions in Test/Sandbox mode).

---

## Project Structure

```text
jobflow-app/
├── README.md
├── index.html
└── supabase/
    └── functions/
        └── stripe-actions/
            └── index.ts

---


