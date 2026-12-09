# 💰 Oneul-eolma (오늘얼마) — Allowance Coach for College Students

> A web service that tells you every day **"how much you can spend today"**, based on your own payday.

- **Deployment URL:** https://oneul-eolma-pink.vercel.app
- **PRD:** [docs/PRD.md](docs/PRD.md) (Korean original: [docs/PRD-ko.md](docs/PRD-ko.md))
- **AI development report:** [docs/AI-Report.md](docs/AI-Report.md)
- Author: Donghyun Shin (신동현, 20230613) · KENTECH Introduction to AI Programming, Assignment 3

The website is in Korean because its users are Korean college students.

## Project Overview
Many college students receive their living allowance, part-time pay, or pocket money all at once. They often spend a lot right after payday and run short just before the next one. Existing budgeting apps only record "how much you spent"; they do not tell you **how much you can still spend today**.

Oneul-eolma sets up a cycle based on the **payday you choose (for example, the 21st of every month)**, sets aside fixed expenses and savings first, and divides the remaining money by the remaining days to give a **daily allowance**. Every time you record an expense, the money left for today and the status (OK / Caution / Over) change immediately.

## Main Features
| Feature | Description |
|---|---|
| 3-step setup wizard | Payday, base budget, fixed expenses and savings goal. Starting mid-cycle also takes the money you have left now into account |
| Today's allowance | Daily allowance, money left for today, status, and a short coach message (coach tone can be chosen) |
| 10-second recording | Record from Home with just an amount and a category. The Tracker also records a memo and date, and supports editing and deleting |
| Expense list | List by cycle and by date, with a category filter and totals |
| Planned expenses | Register large costs such as a travel booking in advance so they are set aside from the start, then mark them [결제 완료] ("Paid") on the day you pay |
| Extra income | Add money received mid-cycle, such as part-time pay, and the allowance updates right away |
| Cycle report | Bar chart by category, daily chart with a daily-budget line, and comparison with the same period of the previous cycle |
| Reflection quiz | Answer "Was this spending really necessary?" for large expenses and days well over the daily budget; regrettable spending is converted into "N cafeteria meals / N hours of part-time work", and your pledge for the next cycle appears on Home |
| Spending-habit avatar | "Me this cycle": the spending habit that grew since the last cycle is shown as a prop and title, and the budget pace as a face (😎 🙂 😅 🥲) (e.g. 😅 카페 단골, "café regular") |
| Recording reminder | Add a daily "record today's spending" alert at a time you choose to your phone calendar; days with no records are pointed out |
| Sample data | Fill in two cycles of sample data with one button to try every feature right away |

All data is stored only in the browser's localStorage and is never sent to a server.

## Pages
| Page | File | Contents |
|---|---|---|
| Home | `index.html` | Service introduction / today's allowance, cycle progress, Quick Record |
| Pace Tracker | `tracker.html` | Setup wizard, expense recording and list, planned expenses, extra income, reminder, settings |
| Report | `report.html` | Cycle report (category and daily charts, comparison with the previous cycle), spending-habit avatar, reflection quiz and past reflections |

## Tech Stack
- HTML5, CSS3, JavaScript (no framework, no build step)
- Browser localStorage
- Deployment: GitHub → Vercel (static site)

## Folder Structure
```
├── index.html / tracker.html / report.html
├── css/style.css
├── js/
│   ├── budget.js       # cycle and daily allowance calculation, input validation (calculation engine separated from the screen)
│   ├── storage.js      # localStorage read/write
│   ├── reminder.js     # calendar reminder file, finding empty days
│   ├── report-calc.js  # cycle report and avatar calculation
│   ├── reflection.js   # reflection quiz questions and results
│   ├── messages.js     # coach sentences for each tone
│   ├── common.js       # shared screen parts (card, navigation, notifications)
│   ├── sample.js       # sample data
│   └── home.js / tracker.js / plan-income.js / report.js / reflect-ui.js
├── tests/              # Node.js tests
└── docs/               # PRD (English; Korean original), AI development report, planning notes (Korean)
```

## How to Run Locally
No installation or build is needed.

1. Clone the repository.
   ```bash
   git clone https://github.com/Shin-King04/oneul-eolma.git
   cd oneul-eolma
   ```
2. Open `index.html` in a browser, or run a simple local server.
   ```bash
   python -m http.server 5500
   ```
   Then open `http://localhost:5500` in the browser.
3. On the first screen, click **[예시 데이터로 둘러보기]** ("Explore with sample data") to see every feature right away.

## Running Tests
The calculation engine, reminder, planned expenses and extra income, report and avatar, and reflection quiz logic are checked with Node.js's built-in test runner (Node 20 or later, no packages to install).
```bash
node --test tests/
```
