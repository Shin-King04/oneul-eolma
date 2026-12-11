# Oneul-eolma (오늘얼마) — Product Requirements Document (PRD)

| Item | Details |
|---|---|
| Service name | Oneul-eolma (오늘얼마, "How much today?") |
| Author | Donghyun Shin (신동현) / 20230613 |
| Course | Introduction to AI Programming — Assignment 3 |

> The website is in Korean because its users are Korean college students. Korean screen text is quoted with an English translation.

---

## 1. Product Overview

**An allowance-coach web service for college students that tells them every day "how much they can spend today", based on their own payday, and helps them look back on where and why they spent the most.**

**Problem.** Many college students receive a whole month's money at once on a fixed day, such as a living allowance, pocket money, or part-time pay. Right after payday they spend freely on delivery food, eating out, and leisure, and large costs such as a travel booking go out all at once, so one or two weeks before the next payday almost nothing is left. Existing budgeting apps show how much was spent but not **how much can still be spent today**. They are based on the 1st of the month, so they do not fit paydays that differ from person to person, they ask for many inputs, and they give no way to look back on whether a purchase was really necessary.

**Solution.**
1. One cycle runs from the user's own **payday** to the day before the next payday.
2. Fixed expenses, the savings goal, and planned large expenses are **set aside from the budget first**, and the rest is divided by the days left to show **today's allowance**.
3. Expenses are recorded with **just an amount and a category**, and the status (OK / Caution / Over) changes immediately.
4. A **report and a reflection quiz** show where and why the money went, and the user leaves a pledge for the next cycle.
5. With no login and no server, all data is stored **only in the user's own browser**.

---

## 2. Target Users

**Primary users:** College students who receive money on a fixed day and manage the month on their own, especially those who spend a lot right after payday and run short at the end of the cycle.

| | Persona ① Hangyeol | Persona ② Seoyun |
|---|---|---|
| Profile | 21, 2nd-year student at KENTECH, lives in a dorm | 22, 3rd-year student at another university, lives alone |
| Income / fixed expenses | Every 21st: living allowance ₩500,000 + undergraduate research pay ₩500,000 / subscriptions (AI, OTT) about ₩50,000 | Every 10th: café part-time pay + pocket money from parents / transportation, subscriptions |
| Pain points | After spending on delivery food and leisure without much thought, only ₩100,000 is left about a week before payday. A trip booking takes a large sum at once. Gave up on budgeting apps because recording was a hassle | Payday is the 10th, so apps based on the 1st of the month do not fit. Wants to save, but nothing is left at the end of the month |
| Wants | Quick recording, today's allowance at a glance, a breakdown of where they spent the most | A cycle that matches their payday; savings set aside first |

---

## 3. Project Goals

| # | Goal | How to check |
|---|---|---|
| G1 | A first-time user finishes setup **within 1 minute** | 3-step setup wizard (step 3 can be skipped) |
| G2 | An expense is recorded **with 2 inputs (amount, category) within 10 seconds** | Quick Record on Home |
| G3 | Today's allowance is visible on Home **without any click** | Top card on Home |
| G4 | After a cycle ends, regrettable spending is reviewed **within 5 minutes** | Reflection quiz with at most 5 questions |
| G5 | Data **stays after refreshing or revisiting**, without a server | localStorage |
| G6 | All 3 pages keep their **layout intact from 375px mobile to PC** | Mobile and PC screen checks |
| G7 | The site is **deployed on Vercel** so anyone can open it by URL | Deployment URL |

**Non-goals:** bank or card integration (it needs approval from financial institutions and a server; a recording reminder is used instead), web push notifications (it needs a push server; a repeating phone-calendar event is used instead), and sign-up, login, server, database, or sync across devices.

---

## 4. Core User Scenario

**Scenario A — Hangyeol's cycle**
1. On payday (the 21st), Hangyeol taps **[3단계로 시작하기]** ("Start in 3 steps") and enters **payday the 21st, base budget ₩1,000,000, subscriptions ₩50,000, savings goal ₩100,000**. Cafeteria meals are free at the school, so in the settings Hangyeol changes the conversion unit to **"치킨 한 마리 20,000원"** (one fried chicken, ₩20,000).
2. Hangyeol registers ₩250,000 for the lodging and KTX train of a **Busan trip** as a planned expense. This cycle has 31 days, so the daily allowance is (1,000,000 − 50,000 − 100,000 − 250,000) ÷ 31 = **₩19,350**.
3. After each payment, Hangyeol enters only the amount and category in **Quick Record** on Home. A daily 9:30 PM **recording reminder** is added to the phone calendar, and after a forgotten day Home shows "어제 기록이 비어 있어요" ("Yesterday's record is empty").
4. After ordering delivery with friends and going over, Hangyeol sees **🚨 초과** (Over) and "오늘 3,000원 넘었어요. 내일은 19,050원이에요" ("You went ₩3,000 over today. Tomorrow's allowance is ₩19,050"), and spends less the next day.
5. On the day the lodging is paid, Hangyeol taps **[결제 완료]** ("Paid"). The money was set aside in advance, so no over-budget warning appears.
6. When the next cycle starts, Home suggests looking back. Hangyeol answers **"꼭 필요한 지출이었나요?"** ("Was this spending really necessary?") for each large expense, sees **"아까운 지출 87,000원 = 치킨 한 마리 × 4 = 알바 8.4시간"** ("Regrettable spending ₩87,000 = 4 fried chickens = 8.4 hours of part-time work") and the avatar **"배달왕 🛵"** ("Delivery King"), and leaves the pledge "배달은 주 2회까지" ("Delivery at most twice a week").

**Scenario B — Seoyun's setup:** Seoyun sets payday to the **10th** and a **₩50,000 savings goal**, so one cycle runs from the 10th to the 9th of the next month. Extra pay from additional part-time shifts, added as **extra income**, raises the allowance for the remaining days.

**Scenario C — A first-time visitor:** **[예시 데이터로 둘러보기]** ("Explore with sample data") fills in two cycles of records so every page can be tried right away. **[내 데이터로 시작하기]** ("Start with my data") then starts the setup.

---

## 5. Feature List

**Priority:** Must-have = core of the service, must be built / Should-have = greatly increases the value / Nice-to-have = built if time allows

| ID | Feature | Description | Priority | Page |
|---|---|---|---|---|
| F1 | Setup wizard | Payday, base budget, fixed expenses and savings goal in 3 steps (mid-cycle start: also the money left now) | Must | Tracker |
| F2 | Today's allowance | Today's allowance, amount left for today, status (✅ 여유 OK / ⚠️ 주의 Caution / 🚨 초과 Over) | Must | Home, Tracker |
| F3 | Expense recording | Home: amount and category only; Tracker: also memo and date | Must | Home, Tracker |
| F4 | Edit and delete | Edit with the form; confirm before deleting | Must | Tracker |
| F5 | Expense list and filter | List by cycle and date, with a category filter and totals | Must | Tracker |
| F6 | Data storage | Saved in localStorage, kept across visits | Must | All |
| F7 | Automatic cycle change | A new cycle starts on payday with the same settings | Must | All |
| F8 | Sample data and reset | Sample data with one button; full reset after confirmation | Must | Home, Tracker |
| F9 | Extra income | Money received mid-cycle raises the allowance for the remaining days | Should | Tracker |
| F10 | Planned expenses | Large expenses registered in advance are set aside; **[결제 완료]** ("Paid") when paid | Should | Tracker, Home |
| F11 | Cycle report | Bar chart by category, daily trend, comparison with the previous cycle | Should | Report |
| F12 | Reflection quiz | Look back on large expenses and heavy-spending days; total regrettable spending and a pledge | Should | Report, Home |
| F12-1 | Conversion unit | Item for converting regrettable spending (default "학식 한 끼 5,000원", one cafeteria meal) and hourly wage | Should | Tracker |
| F13 | Spending-habit avatar | "이번 주기의 나" ("Me this cycle"): an emoji showing the habit that grew and the budget pace | Should | Report |
| F15 | Coach tone | 해요체 (polite) / 반말 (casual) / 정보형 (numbers only) | Should | All |
| F19 | Recording reminder | A daily reminder in the phone calendar; notice for days with no records | Should | Home, Tracker |

**Nice-to-have (future work, out of scope):** F14 spending-type test, F16 "Should I buy it?" calculator, F17 "Who I think I am vs. who I really am", F18 data backup. They were left out to focus on the core flow (setup → record → today's allowance → reflection).

**Categories (7):** Food (식비) / Café & snacks (카페·간식) / Transportation (교통) / Shopping & beauty (쇼핑·뷰티) / Culture & leisure (문화·여가) / Study (학업) / Other (기타)

---

## 6. Page Structure

| Page | Main contents | Features |
|---|---|---|
| **Home** (`index.html`) | First visit: introduction, [3단계로 시작하기], [예시 데이터로 둘러보기]<br>After setup: today's allowance card, cycle progress, Quick Record, today's records, notices for empty days and reflection | F2, F3, F8, F10, F12, F19 |
| **Pace Tracker** (`tracker.html`) | First visit: setup wizard<br>After setup: expense form and list; panels for planned expenses, extra income, reminder, calculation breakdown, settings | F1–F10, F12-1, F15, F19 |
| **Report** (`report.html`) | Cycle selector (◀ ▶); tab ① Cycle Report: avatar, charts, comparison; tab ② Reflection: quiz, results, past reflections | F11–F13 |

**Navigation:** Every page has the same menu (홈 Home / 트래커 Tracker / 리포트 Report) and highlights the current page.

---

## 7. Technical Requirements

| Area | Choice | Reason |
|---|---|---|
| Structure | HTML5 (3 pages) | Clear role for each page, simple links |
| Style | CSS3 (Flexbox, Grid, media queries, CSS variables) | Mobile-first; colors and spacing managed in one place |
| Behavior | Vanilla JavaScript (ES6+) | Without a framework, I can understand and explain how it works |
| Storage | Browser localStorage | No server; money information never leaves the browser |
| Charts | CSS bars, SVG (no library) | Simple, no dependencies |
| Deployment | GitHub + Vercel (static site) | Deploys automatically on push |
| Testing | Node.js built-in test runner (`node --test`) | Calculation logic is separated from the screen and tested without a browser |

**Core calculation**
```
Spendable money   = base budget + extra income − fixed expenses − savings goal − planned expenses
Today's allowance = (spendable money − money spent up to yesterday) ÷ days left (including today)
Left for today    = today's allowance − money spent today
```
It runs by opening `index.html` or with a static server, with no installation or build. Target browsers: latest Chrome, Edge, Safari, and mobile browsers.

---

## 8. Design Requirements

- **Visual style:** a friendly coach — rounded cards, soft shadows, emoji accents. Amounts are large and bold, descriptions small and light. Screen text is in Korean familiar to Korean college students.
- **Colors:** main coral `#FF7A59` (buttons, highlights, current menu), background `#FFF8F5`, text `#2B2B2B`. Status colors OK `#16A34A` / Caution `#EAB308` / Over `#DC2626` are used only for status, so coral is not mistaken for a warning.
- **Layout:** mobile first. One column of cards at 375px, two columns from 768px, maximum width 960px. The "today's allowance" card is the largest, at the top of Home.
- **Navigation:** a tab bar fixed at the bottom on mobile (easy to reach with a thumb), a top menu on PC, and tabs inside the Report page.
- **UX principles:**
  1. **At a glance:** today's allowance is visible without any click.
  2. **Minimal input:** Quick Record takes only the amount and the category.
  3. **Instant feedback:** recording, editing, or deleting updates the allowance and status immediately.
  4. **Not by color alone:** status is shown with color, an icon, and text together.
  5. **A coach that does not blame:** going over is never scolded; the coach shows how to manage tomorrow.
  6. **Preventing mistakes:** input error messages, and confirmation before deleting or resetting.
  7. **Privacy reassurance:** the screen tells the user that data is stored only in their browser.

---

## 9. Milestones

| Step | Milestone | Done when |
|---|---|---|
| 1 | **PRD complete** | This document is finalized and committed to GitHub before any code |
| 2 | **First prototype** | 3 pages, shared navigation, and the Must features (F1–F8) work |
| 3 | **Vercel deployment** | Automatic deployment on every push is set up, and the site is redeployed each time a feature is added |
| 4 | **Final implementation** | Should features are complete, bugs are fixed, and all pages and features are checked at the deployment URL |

Deployment is not left until the end: the Must features are deployed first, and then the Should features are added one by one.

---

## Appendix A. Key Rules

- **Cycle (F1, F7):** from payday to the day before the next payday; a day that does not exist in a month (29th–31st) becomes that month's last day. When starting mid-cycle, the app asks for the money left now and treats "base budget − money left" as already spent.
- **Allowance and status (F2):** calculated from the money spent up to yesterday, so it does not change during the day, and rounded down to the nearest ₩10. OK if more than 30% of today's allowance is left, Caution at 30% or less, Over below ₩0, and "예산 소진" (budget used up) when the allowance is ₩0.
- **Planned expenses (F10):** set aside from the budget from the start, paid or not. [결제 완료] ("Paid") creates an expense record that is not subtracted twice; it can be undone, and editing or deleting the record also updates the plan.
- **Cycle report (F11):** recalculated from the records every time. Paid planned expenses count in the totals but not in the daily trend or comparisons. A cycle in progress is compared with the same number of days of the previous cycle.
- **Reflection quiz (F12, F12-1):** the 3 largest expenses (excluding planned expenses) plus up to 2 days whose total is at least 1.5 times the daily budget (at most 5 questions). Answers: 필요했어요 (Necessary) / 애매해요 (Not sure) / 아까워요 (Regrettable, with a reason). A large expense counts in full; a heavy-spending day counts only the amount over the daily budget. The result is converted with the conversion unit and the hourly wage (default: minimum wage ₩10,320). Home shows a reflection notice during the first 7 days of a new cycle and the pledge during the next cycle.
- **Spending-habit avatar (F13):** prop and title from the category whose share grew the most (by at least 5 percentage points), otherwise the largest category; "배달왕 🛵" when memos with "배달" (delivery) make up 30% or more of food spending. Face by budget pace: 😎 80% or less, 🙂 100% or less, 😅 120% or less, 🥲 above that.
- **Recording reminder (F19):** a daily event "오늘 지출 기록하기" ("Record today's spending", default 21:30) through a Google Calendar link or an .ics file. Home points out days from yesterday back to 3 days ago that have no records and were not marked [안 썼어요] ("Didn't spend").
- **Input validation:** amounts are whole numbers of ₩1 or more; expense dates are not in the future and within 1 year; memos up to 30 characters, plan and income names up to 20, pledges up to 40; conversion price and hourly wage ₩100 or more. Errors appear below the input field.
