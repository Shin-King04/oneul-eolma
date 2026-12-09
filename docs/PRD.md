# Oneul-eolma (오늘얼마) — Product Requirements Document (PRD)

| Item | Details |
|---|---|
| Service name | Oneul-eolma (오늘얼마, "How much today?") |
| Author | Donghyun Shin (신동현) / 20230613 |
| Course | Introduction to AI Programming — Assignment 3 |

> The website itself is in Korean because its users are Korean college students. Korean screen text is quoted as it appears on the site, with an English translation.

---

## 1. Product Overview

**An allowance-coach web service for college students that tells them every day "how much they can spend today", based on their own payday, and helps them look back on where and why they spent the most.**

### Problem
Many college students receive **a whole month's money at once on a fixed day**, such as a school living allowance, pocket money, or part-time pay. Right after payday they feel well off and spend freely on delivery food, eating out, and leisure, and large costs such as a travel booking can go out all at once. Then, one or two weeks before the next payday, they find almost nothing left and regret it.

Existing budgeting apps do not help much with this problem.
- They show how much you have spent, but not **how much you can still spend today**.
- They are based on the 1st of the month, so they do not fit **paydays that differ from person to person**, such as the 21st or the 10th.
- They ask for many inputs, so people **give up after a few days**.
- They give **no way to look back** on whether a purchase was really necessary.

### Solution
1. One cycle runs from the user's own **payday** to the day before the next payday.
2. Fixed expenses, the savings goal, and planned large expenses are **set aside from the budget first**, and the remaining money is divided by the remaining days to show **today's allowance** (how much the user can spend today).
3. Expenses are recorded **quickly with just an amount and a category**, and the money left and the status (OK / Caution / Over) change immediately.
4. The **report and the reflection quiz** help the user look back on where and why they spent the most, and leave a pledge for the next cycle.
5. With no login and no server, all data is stored **only in the user's own browser**.

---

## 2. Target Users

**Primary users:** College students who receive living money on a fixed day and must manage the month on their own, especially those who want to break the pattern of spending a lot right after payday and running short at the end of the cycle.

### Persona ① Hangyeol (21, 2nd-year student at KENTECH, lives in a dorm)
| Item | Details |
|---|---|
| Income / fixed expenses | Every 21st: school living allowance ₩500,000 + undergraduate research pay ₩500,000 = ₩1,000,000 / subscriptions (AI, OTT) about ₩50,000 |
| Pain points | After spending on delivery food, eating out, and leisure without much thought, only ₩100,000 is left about a week before the next payday. Booking a trip takes a large sum at once, and money suddenly runs short. Gave up on budgeting apps because recording was a hassle |
| Wants | Quick recording, today's allowance at a glance, and a breakdown of where they spent the most |

### Persona ② Seoyun (22, 3rd-year student at another university, lives alone)
| Item | Details |
|---|---|
| Income / fixed expenses | Every 10th: café part-time pay + pocket money from parents / transportation, subscriptions |
| Pain points | Payday is the 10th, so apps based on the 1st of the month do not fit. Wants to save, but nothing is left at the end of the month |
| Wants | A cycle that matches their own payday; setting savings aside first and living on the rest |

### Pain points and the features that solve them
| Pain point | Feature |
|---|---|
| Spends a lot right after payday and runs short at the end of the cycle | Today's allowance and status warning (F2) |
| Paydays differ from person to person | Setting one's own payday (F1) |
| Wants to save, but nothing is left | Savings goal set aside before calculating (F1) |
| Large costs such as a travel booking go out all at once | Planned expenses (F10) |
| Recording is a hassle and easy to forget | Quick Record (F3), recording reminder (F19) |
| Wants to see where the money went, by category | Category filter (F5), cycle report (F11), spending-habit avatar (F13) |
| Regrets spending only after the money is gone | Reflection quiz (F12) |

---

## 3. Project Goals

| # | Goal | How to check |
|---|---|---|
| G1 | A first-time user finishes the initial setup **within 1 minute** | 3-step setup wizard (step 3 can be skipped) |
| G2 | An expense is recorded **with 2 inputs (amount, category) within 10 seconds** | Quick Record on Home |
| G3 | On opening Home, today's allowance is visible **without any click** | Top card on Home |
| G4 | After a cycle ends, the user reviews regrettable spending **within 5 minutes** | Reflection quiz with at most 5 questions |
| G5 | Data **stays after refreshing or revisiting**, without a server | localStorage |
| G6 | All 3 pages keep their **layout intact from 375px mobile to PC** | Mobile and PC screen checks |
| G7 | The site is **deployed on Vercel** so anyone can open it by URL | Deployment URL |

**Non-goals**
- Bank or card integration and automatic expense collection: these need approval from financial institutions and a server. Instead, a recording reminder (F19) helps users not forget to record.
- Web push notifications: these need a push server. Instead, alerts from a repeating event in the phone's calendar are used.
- Sign-up, login, server, database, and sync across devices

---

## 4. Core User Scenario

### Scenario A — Hangyeol's cycle
1. On **12/21**, Hangyeol receives ₩1,000,000 (living allowance + research pay) and taps **[3단계로 시작하기]** ("Start in 3 steps") on Oneul-eolma.
2. In the setup wizard, Hangyeol enters **payday: the 21st, base budget ₩1,000,000, subscriptions ₩50,000, savings goal ₩100,000**. Cafeteria meals are free at the school, so in the Tracker settings Hangyeol changes the conversion unit from "학식 한 끼 5,000원" (one cafeteria meal, ₩5,000) to **"치킨 한 마리 20,000원"** (one fried chicken, ₩20,000).
3. Hangyeol registers ₩250,000 for the lodging and KTX train of a **12/27 Busan trip** as a planned expense. The daily allowance is calculated with this money set aside: (1,000,000 − 50,000 − 100,000 − 250,000) ÷ 31 days = **₩19,350 per day**.
4. After each payment, Hangyeol enters only the amount and category in **Quick Record** on Home. Hangyeol adds a **recording reminder** at 9:30 PM every day to the phone calendar. On a day Hangyeol forgets, the notice "어제 기록이 비어 있어요" ("Yesterday's record is empty") appears the next day, and Hangyeol fills it in.
5. After ordering delivery with friends and going over the allowance, Hangyeol sees the **🚨 초과** (Over) status with the message "오늘 3,000원 넘었어요. 내일은 19,050원이에요" ("You went ₩3,000 over today. Tomorrow's allowance is ₩19,050"), and spends less the next day.
6. On the day the lodging is paid, Hangyeol taps **[결제 완료]** ("Paid"). The money was set aside in advance, so no over-budget warning appears.
7. When the new cycle starts on **1/21**, a notice on Home suggests looking back on the last cycle. Hangyeol answers **"꼭 필요한 지출이었나요?"** ("Was this spending really necessary?") for each large expense, sees **"아까운 지출 87,000원 = 치킨 한 마리 × 4 = 알바 8.4시간"** ("Regrettable spending ₩87,000 = 4 fried chickens = 8.4 hours of part-time work") and the avatar **"배달왕 🛵"** ("Delivery King"), and leaves the pledge "배달은 주 2회까지" ("Delivery at most twice a week") for the next cycle.

### Scenario B — Seoyun's first setup
Seoyun sets payday to the **10th**, enters transportation and subscriptions as fixed expenses, and sets a **savings goal of ₩50,000**. One cycle runs from the 10th to the 9th of the next month, and the daily allowance is shown with the savings set aside first. When Seoyun adds extra pay from additional part-time shifts in the middle of the cycle as **extra income**, the allowance for the remaining days goes up.

### Scenario C — A first-time visitor
Tapping **[예시 데이터로 둘러보기]** ("Explore with sample data") on Home fills in two cycles of a college student's records, so the visitor can try the Tracker, Report, and reflection quiz right away. Afterwards, **[내 데이터로 시작하기]** ("Start with my data") starts the setup.

---

## 5. Feature List

**Priority:** Must-have = core of the service, must be built / Should-have = greatly increases the value of the service / Nice-to-have = built if time allows

| ID | Feature | Description | Priority | Page |
|---|---|---|---|---|
| F1 | Setup wizard | Set payday, base budget, and fixed expenses & savings goal in 3 steps (when starting mid-cycle, also enter the money left now) | Must | Tracker |
| F2 | Today's allowance | Show today's allowance, the amount left for today, and the status (✅ 여유 OK / ⚠️ 주의 Caution / 🚨 초과 Over) | Must | Home, Tracker |
| F3 | Expense recording | Quick Record on Home takes only amount and category; the Tracker also records a memo and date | Must | Home, Tracker |
| F4 | Edit and delete expenses | Edit with the input form; confirm before deleting | Must | Tracker |
| F5 | Expense list and filter | List by cycle and by date, with a category filter and totals | Must | Tracker |
| F6 | Data storage | Save to localStorage so data stays across visits | Must | All |
| F7 | Automatic cycle change | On payday, a new cycle starts with the same settings | Must | All |
| F8 | Sample data and reset | Fill in sample data with one button; reset everything after confirmation | Must | Home, Tracker |
| F9 | Extra income | Add money received mid-cycle and reflect it in the allowance for the remaining days | Should | Tracker |
| F10 | Planned expenses | Register large expenses in advance to set them aside from the budget; mark **[결제 완료]** ("Paid") when paid | Should | Tracker, Home |
| F11 | Cycle report | Bar chart by category, daily spending trend, comparison with the previous cycle | Should | Report |
| F12 | Reflection quiz | Look back on large expenses and heavy-spending days, then record the total regrettable spending and a pledge for the next cycle | Should | Report, Home |
| F12-1 | Conversion unit setting | Set the item used to convert regrettable spending (default "학식 한 끼 5,000원", one cafeteria meal) and the hourly wage | Should | Tracker |
| F13 | Spending-habit avatar | "이번 주기의 나" ("Me this cycle"): an emoji character showing the spending habit that grew and the budget pace | Should | Report |
| F15 | Coach tone | Choose polite (해요체), casual (반말), or numbers only (정보형) | Should | All |
| F19 | Recording reminder | Add a daily recording reminder to the phone calendar; notify about days with no records | Should | Home, Tracker |

**Future work (Nice-to-have, out of scope):** F14 spending-type test, F16 "Should I buy it?" calculator, F17 "Who I think I am vs. who I really am", F18 data backup. They were left out to focus on the core flow (setup → record → today's allowance → reflection).

**Categories (7):** Food (식비) / Café & snacks (카페·간식) / Transportation (교통) / Shopping & beauty (쇼핑·뷰티) / Culture & leisure (문화·여가) / Study (학업) / Other (기타)

Detailed rules for each feature are in Appendix A.

---

## 6. Page Structure

```
Oneul-eolma
├── Home (index.html)
├── Pace Tracker (tracker.html)
└── Report (report.html)
    ├── Tab ① Cycle Report
    └── Tab ② Reflection
```

| Page | Main contents | Features |
|---|---|---|
| **Home** | First visit: service introduction, [3단계로 시작하기] ("Start in 3 steps") and [예시 데이터로 둘러보기] ("Explore with sample data")<br>After setup: today's allowance card, cycle progress, Quick Record, today's records, notices for empty days and reflection | F2, F3, F8, F10, F12, F19 |
| **Pace Tracker** | First visit: setup wizard<br>After setup: expense form and list; panels for planned expenses, extra income, reminder, calculation breakdown, and settings | F1–F10, F12-1, F15, F19 |
| **Report** | Cycle selector (◀ ▶); Tab ① avatar, charts, comparison with the previous cycle; Tab ② reflection quiz, results, past reflections | F11–F13 |

**Navigation:** Every page has the same menu (Home 홈 / Tracker 트래커 / Report 리포트) and highlights the current page.

---

## 7. Technical Requirements

| Area | Choice | Reason |
|---|---|---|
| Structure | HTML5 (3 pages) | Each page has a clear role, and the link structure stays simple |
| Style | CSS3 (Flexbox, Grid, media queries, CSS variables) | Mobile-first responsive design; colors and spacing are managed in one place |
| Behavior | Vanilla JavaScript (ES6+) | Without a framework, I can understand and explain how it works |
| Storage | Browser localStorage | Keeps data without a server and never sends money information outside |
| Charts | CSS bars, SVG (no library) | Simple implementation with no dependencies |
| Deployment | GitHub + Vercel (static site) | Deploys automatically on push |
| Testing | Node.js built-in test runner (`node --test`) | Calculation logic is separated from the screen and checked without a browser |

### File structure
```
/
├── index.html / tracker.html / report.html
├── css/style.css
├── js/
│   ├── budget.js        # cycle and allowance calculation, input validation
│   ├── storage.js       # localStorage read/write
│   ├── report-calc.js   # report and avatar calculation
│   ├── reflection.js    # reflection quiz questions and results
│   ├── reminder.js      # calendar events, finding empty days
│   ├── messages.js      # sentences for each coach tone
│   ├── common.js        # shared screen parts
│   ├── sample.js        # sample data
│   └── home.js / tracker.js / plan-income.js / report.js / reflect-ui.js  # screens for each page
├── tests/               # tests for the calculation logic
├── docs/                # PRD, planning notes, AI report
└── README.md
```

### Core calculation
```
Spendable money   = base budget + extra income − fixed expenses − savings goal − planned expenses
Today's allowance = (spendable money − money spent up to yesterday) ÷ days left (including today)
Left for today    = today's allowance − money spent today
```
Detailed calculation rules are in Appendix A, the stored data in Appendix B, and input validation in Appendix C.

**Runtime environment:** Runs by opening `index.html` or with a static server, with no installation or build. Target browsers: latest Chrome, Edge, Safari, and mobile browsers.

---

## 8. Design Requirements

**Visual style:** A friendly-coach mood with rounded cards, soft shadows, and emoji accents. Amounts are large and bold and descriptions are small and light, so the important information is seen first. Screen text is written in Korean that is familiar to Korean college students.

**Colors**
| Use | Color | Where |
|---|---|---|
| Main (coral) | `#FF7A59` | Main buttons, highlights, current menu |
| Background | `#FFF8F5` | Page background (warm ivory) |
| Body text | `#2B2B2B` | Text |
| OK / Caution / Over | `#16A34A` / `#EAB308` / `#DC2626` | Status display only |

The main color and the status colors are kept separate, so coral is not mistaken for a warning.

**Layout:** Mobile first. One column of cards at 375px, two columns at 768px and above, maximum content width 960px. The "today's allowance" card is the largest, at the top of Home.

**Navigation:** The same 3 menu items on every page, with the current page highlighted. On mobile, a tab bar fixed at the bottom of the screen (easy to reach with a thumb); on PC, a menu at the top. Inside the Report page, tabs switch between "주기 리포트" (Cycle Report) and "정산 회고" (Reflection).

**UX principles**
1. **At a glance:** Today's allowance is visible right away, without any click.
2. **Minimal input:** Quick Record takes only two inputs, the amount and the category.
3. **Instant feedback:** Recording, editing, or deleting updates the allowance and status immediately.
4. **Not by color alone:** The status is shown with color, an icon, and text together.
5. **A coach that does not blame:** Going over is never scolded; the coach shows how to manage tomorrow.
6. **Preventing mistakes:** Input error messages, and confirmation before deleting or resetting.
7. **Privacy reassurance:** The screen tells the user that data is stored only in their browser.

---

## 9. Milestones

| Step | Milestone | Done when |
|---|---|---|
| 1 | **PRD complete** | This document is finalized and committed to GitHub before any code |
| 2 | **First prototype** | 3 pages, shared navigation, and the Must features (F1–F8) work |
| 3 | **Vercel deployment** | Automatic deployment on every push to GitHub is set up, and the site is redeployed each time a feature is added |
| 4 | **Final implementation** | Should features are complete, bugs are fixed, and all pages and features are checked at the deployment URL |

Deployment is not left until the end: the Must features are deployed first, and then the Should features are added one by one.

---

## Appendix A. Detailed Rules

**Cycle and allowance (F1, F2, F7)**
- A cycle runs from payday to the day before the next payday. A date that does not exist in a month (the 29th to 31st) is treated as the last day of that month.
- Today's allowance is calculated from the money spent "up to yesterday", so it does not change during the day; recording today's spending only reduces the amount left for today.
- The allowance is rounded down to the nearest ₩10.
- Status: OK if the amount left for today is more than 30% of the allowance, Caution if it is 30% or less, and Over if it is below ₩0. If the whole cycle's money is used up and the allowance is ₩0, the status is "예산 소진" (budget used up).
- If the spendable money is ₩0 or less, the user is asked to adjust the fixed expenses or the savings goal.
- When the user starts in the middle of a cycle, the app asks for the money left now and treats "base budget − money left" as already spent. Records dated before the setup day are not subtracted twice.
- Step 3 of the setup wizard (fixed expenses and savings) can be skipped, and the settings can be changed in the Tracker at any time or the wizard can be run again. When the payday is changed, a confirmation window first shows the new cycle period.
- A new cycle starts with the same settings, and the previous cycle's settings are kept so that past report numbers do not change.

**Recording (F3–F5, F8)**
- Past dates can be recorded up to 1 year back (for forgotten expenses). Spending in past cycles does not affect today's allowance.
- The list shows the newest first, grouped by date, and choosing a category filter shows its total.
- While sample data is shown, a [내 데이터로 시작하기] ("Start with my data") banner appears at the top of every page.

**Extra income and planned expenses (F9, F10)**
- Extra income is added to the current cycle only and can be deleted. The date received must be between the first day of the current cycle (or the setup day, for a mid-cycle start) and today.
- A planned expense is set aside from the budget from the start, whether paid or not. Tapping [결제 완료] ("Paid") creates an expense record marked as a planned expense, but it is not subtracted twice in the allowance or the over-budget check. It can be undone ([되돌리기], "Undo") or deleted, and Home shows the next upcoming plan.
- Before payment, a planned expense is subtracted in the cycle of its planned date; after payment, in the cycle of the actual payment date. Paying a next-cycle plan early shows a confirmation window.
- Editing the amount or date of a payment record also updates the plan, and deleting the record returns the plan to unpaid.

**Cycle report (F11)**
- The report is recalculated from the expense records every time, without stored summaries. ◀ ▶ selects past cycles (up to 1 year back).
- Total spending and category totals include paid planned expenses; the daily average, daily trend, budget usage, and comparison with the previous cycle exclude them.
- A cycle in progress is compared with the same number of days of the previous cycle (for example, on day 21, with the first 21 days of the previous cycle). If the previous cycle has no records, no comparison is made.
- Days with ₩0 spending are counted only from the setup day to yesterday.

**Reflection quiz (F12, F12-1)**
- Questions: the 3 largest expenses excluding planned expenses, plus the 2 days with the highest totals among days whose total is at least 1.5 times the daily budget (spendable money ÷ days in the cycle). Days already asked about through a large expense are excluded, and questions are shown one at a time in date order (at most 5 questions).
- Answers: 필요했어요 (Necessary) / 애매해요 (Not sure) / 아까워요 (Regrettable). For "Regrettable", the user picks a reason: 충동구매 (impulse buying) / 약속·분위기 (plans with friends, the mood) / 스트레스 (stress) / 귀찮아서 (couldn't be bothered).
- Regrettable spending: a large expense counts in full; a heavy-spending day counts only the amount over the daily budget.
- Conversion: regrettable spending ÷ the conversion unit's price (rounded down) = "item × N", and ÷ the hourly wage (to one decimal place) = "N hours of part-time work". The default hourly wage is the 2026 minimum wage, ₩10,320.
- Results: the most regretted category and reason, and suggested pledges (the pledge for the most regretted reason, then the one for the category; if there is no regrettable spending, "지금처럼 기록 꾸준히 하기", "keep recording like now"). The user can write their own pledge or leave it empty.
- During the first 7 days of a new cycle, if the previous cycle has records but no full-cycle reflection, Home shows a notice, and the pledge is shown on the Home cycle card in the next cycle.
- A check-up ("지금까지 점검하기", "check up so far") is possible in the middle of a cycle as well. If records are added to that cycle after a reflection is saved, the app shows how many were added, and [다시 하기] ("Do it again") includes the new records. Past reflections can be viewed in a list.

**Spending-habit avatar (F13)**
- Prop and title: the category whose share grew the most compared with the previous cycle, by at least 5 percentage points. If there is none, the category with the most spending. If it is food and expenses with "배달" (delivery) in the memo make up 30% or more of food spending, the title is "배달왕 🛵" (Delivery King).
- Face: by budget pace (money spent ÷ money that should have been spent so far): 80% or less 😎, 100% or less 🙂, 120% or less 😅, above that 🥲.
- Planned expenses are excluded, and the rules can be viewed inside the card.

**Coach tone (F15)**
- 해요체 (polite, default) / 반말 (casual) / 정보형 (numbers only). Applied to the allowance message, the over-budget feedback, and the reflection result sentence.

**Recording reminder (F19)**
- At a time the user chooses (default 21:30), a daily repeating event "오늘 지출 기록하기" ("Record today's spending") is added through a Google Calendar link or an .ics file (iPhone, Galaxy, Outlook). The calendar sends the alert, so it arrives even when the site is closed.
- If any day from yesterday back to 3 days ago has no records and was not marked [안 썼어요] ("Didn't spend"), Home shows a notice. Days before the setup day and today are not checked.

## Appendix B. Stored Data (localStorage)

| Key | Contents |
|---|---|
| `settings` | Payday, base budget, fixed expenses, savings goal, coach tone, conversion unit, hourly wage, reminder time, setup day, and so on |
| `cycles` | Settings kept for each cycle (budget, fixed expenses, savings goal, extra income, and the money left at setup for a mid-cycle start) |
| `expenses` | Expenses `{ id, date, amount, category, memo, planned, planId, createdAt }` |
| `plans` | Planned expenses `{ id, name, date, amount, category, paid, paidDate, expenseId }` |
| `reflections` | Reflection for each cycle `{ cycleStart, cycleEnd, partial, lastDay, savedAt, questions, answers, result, pledge }` |
| `noSpendDays` | Dates marked [안 썼어요] ("Didn't spend") |
| `isSample` | Whether sample data is being shown |

## Appendix C. Input Validation

| Input | Rule |
|---|---|
| Amount | Whole number of ₩1 or more |
| Date | Not in the future; within 1 year from today |
| Payday | Whole number from 1 to 31 |
| Money left now | ₩0 or more, no more than the base budget |
| Memo | Up to 30 characters (optional) |
| Planned expense | Name 1–20 characters; planned date from the first day of the current cycle up to 1 year ahead |
| Extra income | Name up to 20 characters (optional); date received not in the future |
| Reminder time | 00:00–23:59 |
| Reflection pledge | Up to 40 characters (optional) |
| Conversion price, hourly wage | ₩100 or more (if the item is free, the user is guided to choose another item) |

Errors are shown as a message below the input field.
