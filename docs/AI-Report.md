# AI-Assisted Development and Deployment Report — Oneul-eolma (오늘얼마)

| Item | Details |
|---|---|
| Author | Donghyun Shin (신동현) / 20230613 |
| Course | Introduction to AI Programming — Assignment 3 |
| Deployment URL | https://oneul-eolma-pink.vercel.app |
| GitHub repository | https://github.com/Shin-King04/oneul-eolma |

---

## 1. AI Tool Used

- **Claude Code** (the Code tab of the Claude desktop app, model: Claude Opus 5.5)
- I used it as one continuous workflow: discussing the plan in conversation → writing the PRD → writing the code → checking the screens in the app's built-in browser → running Node.js tests → committing with Git.

## 2. Tasks I Asked AI to Help With

| Stage | What I asked the AI to do | What I did |
|---|---|---|
| Planning | Analyze the assignment rubric; ask me questions to make my idea concrete (income structure, how to record, first-screen flow) | Chose the topic and target users; decided the core ideas (a cycle based on my own payday, planned expenses, reflection quiz, coach tone, conversion unit) |
| PRD | Organize what I decided into the 9 PRD sections the assignment requires | Decided the PRD content: personas and scenario from my own experience (living allowance on the 21st, subscriptions) with real amounts, feature priorities, final review |
| Implementation | Write the HTML/CSS/JavaScript code and tests for the calculation logic | Checked the screens myself and asked for features and changes; reviewed the rules for edge cases |
| Verification | Check mobile and PC screens in the browser and find bugs | Confirmed each problem and decided how to fix it |
| Deployment | Push to GitHub, guide the Vercel deployment, draft the README | Confirmed the accounts and deployed |

## 3. Representative Prompts

The prompts were written in Korean. Each is quoted as written, followed by an English translation and what changed as a result.

### Prompt 1 — My own payday instead of the 1st of the month
> "우리 학교 학생들은 매달 생활지원비를 받는데, 매달 21일에 받는단 말야. 이것처럼 사람마다 급여 받는 날이 다르니까, 개인이 직접 1달 기준일을 정할 수 있게 하는게 좋을 것 같아."
>
> *"Students at my school get a living allowance every month, on the 21st. Since people get paid on different days like this, I think each person should be able to set their own monthly start day."*

Result: the AI's first proposal counted a month from the 1st. I changed it to a **payday the user sets (1–31)**, and this became the main difference from other budgeting apps.

### Prompt 2 — A conversion unit the user can change
> "학식 한끼 가격 5000원으로 해도 되는데, 나 같은 경우는 학식도 공짜거든. 그래서 이런건 자기가 금액 수정할 수 있게 해줬으면 좋겠어. 구독료는 AI나 OTT 그런거 대충 해서 5만원? 정도로"
>
> *"Using ₩5,000 for a cafeteria meal is fine, but for me cafeteria meals are free. So I'd like people to be able to change this amount themselves. For subscriptions, AI and OTT services, roughly ₩50,000."*

Result: the fixed "N cafeteria meals" conversion became a **conversion unit with an item and price the user sets** (F12-1).

### Prompt 3 — Card integration or a reminder
> "혹시 카드 연동하는게 구현하는게 매우 힘들까? 힘들다면 쓸때마다가 아니라 하루의 마무리 쯤에 오늘의 지출을 기록하라는 리마인더를 한번씩 보내는 것도 좋을 것 같아. 우선 카드 연동이 구현 쉬운지 또는 rubric 기준에 좋은 영향을 끼치는지 판단해서 말해줘."
>
> *"Would card integration be very hard to build? If so, instead of every payment, it might be good to send a reminder once at the end of the day to record today's spending. First, judge whether card integration is easy to build and whether it helps under the rubric."*

Result: card integration needs approval from financial institutions and a server, so I left it out and recorded the reason in the PRD's Non-goals. Instead I built my reminder idea without a server: **a daily event in the phone calendar and a notice for days with no records** (F19).

### Prompt 4 — Reviewing the avatar
> "아바타가 각 카테고리별로 하나씩 만들어져있는거야? 너는 아바타에 대해서 어떻게 생각해?"
>
> *"Is there one avatar made for each category? What do you think about the avatar?"*

Result: this revealed two weaknesses in the AI's first avatar, which was based on the category with the most spending. College students almost always spend the most on food, so the avatar was always the same, and the budget status was hard to see. Of the three improvements the AI suggested, **I chose two**: the category that grew the most since the last cycle, and a face that shows the budget pace.

### Prompt 5 — Questioning a feature
> "근데 F14는 왜 필요한거지?"
>
> *"But why do we need F14?"*

Result: the AI's reason for keeping the spending-type test (F14) was only that it was already in the menu, which is not a reason the service needs it. I **removed the test and its page**, because it did not use the user's records and was not connected to the core flow. The site became 3 complete pages.

## 4. What I Modified or Improved

- **Payday-based cycle:** changed the AI's start-of-month proposal to a payday the user chooses (Prompt 1).
- **Planned expenses:** from my own experience of a trip booking taking a large sum at once, I added planned expenses that are set aside from the budget from the start. When they are paid, they are not subtracted twice and do not trigger an over-budget warning.
- **Conversion unit:** made the conversion item and price editable, because cafeteria meals are free at my school (Prompt 2).
- **Reminder instead of card integration:** decided to leave card integration out and solve "forgetting to record" with a calendar reminder (Prompt 3).
- **Starting in the middle of a cycle:** testing showed that the first version divided the whole budget by the days left. Starting in the middle of a cycle (on 12/5) gave ₩53,120 a day and showed only 3% of the budget used. I decided to fix this by asking for "the money left now" in the setup wizard, which gave ₩28,120 a day and 47% used.
- **Avatar:** kept it to combinations of emoji instead of drawn characters or animation, so it stays simple and reliable. Chose the "category that grew" and "face by budget pace" options, and showed the budget status with a face instead of a body-shape change, which could read as mocking (Prompt 4).
- **Recording past dates:** instead of blocking records in past cycles, I allowed dates up to 1 year back, because people may remember a forgotten expense later. The report is recalculated from the records each time.
- **Scope:** removed the spending-type test and its page, and moved the "Should I buy it?" calculator to future work, to focus on completeness instead of the number of features (Prompt 5).
- **Sample data banner:** asked for the small "Start with my data" link to become a large button, so a first-time visitor clearly sees how to start with their own data. While checking it, I found that the same button stayed on the setup screen, and had it fixed.
- **Rules where I adopted the AI's numbers after review:** for the reflection quiz, I set the direction (ask about large expenses and days with heavy spending), and the AI suggested the exact numbers (1.5 times the daily budget, 2 days) and counting only the amount over the daily budget for such a day. In the same way, the AI suggested which report totals include planned expenses and comparing a cycle in progress with the same number of days of the previous cycle. I reviewed these rules and kept them.

## 5. Bugs, Errors, and Limitations

### How I found problems
- The calculation logic is separated from the screen and checked with **77 Node.js tests** (`node --test tests/`), including the PRD scenario numbers (₩19,350 a day, ₩19,050 the next day after going ₩3,000 over). Tests also check that the report gives the same numbers as the Home calculation engine.
- I checked every page at mobile (375px) and PC widths in the built-in browser, and then on a real Samsung Galaxy phone (Samsung Internet).
- On the deployed site and with `index.html` opened directly, I went through the whole first-visit flow in a Chrome profile with no saved data (like an incognito window), with no console errors.
- I recorded **25 problems** with their causes and fixes in the planning notes (`docs/기획-결정-기록.md`, Korean). Representative ones:

| Problem | Cause | Fix |
|---|---|---|
| On mobile, the bottom tab bar moved up and covered the logo | `backdrop-filter` on the header changed what the fixed tab bar was positioned against | Removed `backdrop-filter` |
| The app stopped when saved data had the wrong shape (`expenses.filter is not a function`) | Data read from localStorage was not checked | Check whether it is a list or object, and use the default if not |
| Korean grammar errors such as "저축 목표을" | The object particle was fixed as "을" | Added a function that picks the particle by whether the last syllable ends in a consonant |
| Calendar file (.ics): long Korean event text could break | An .ics line is limited to 75 bytes, and a Korean character is 3 bytes | Folded lines by whole characters, and tested a 23:55 reminder whose end time passes midnight |
| After quick recording on Home, the result could not be seen | Quick Record is low on the screen, so the card at the top was off screen | The notification also shows the money left for today (or the amount over) |
| The report said "17 days with ₩0 spending" for a user who started mid-cycle | Days before setup and today were counted | Count only from the setup day to yesterday |
| The expected Vercel address was someone else's site | The same name was already taken | Used the real address from Vercel's domain settings |
| The sample reflection showed regrettable spending in ₩1 units | The sample used a different daily-budget rounding than the report | Used the same ₩10 rounding as the report |

### Limitations
- **Data stays in one browser:** data in localStorage is not shared between a phone and a laptop, and clearing browser data deletes it. Data backup (F18) was left out of scope.
- **Manual entry:** importing card transactions needs financial-institution approval and a server. The reminder only helps users not forget.
- **The reminder is a calendar event:** it is not sent by the site, so it also arrives on days already recorded.
- **Delivery detection depends on the memo:** the "Delivery King" avatar counts expenses with "배달" (delivery) in the memo. Quick Record on Home has no memo, so delivery recorded only that way is not counted.
- **Fixed thresholds:** the reflection quiz threshold (1.5 times the daily budget) and the avatar thresholds (5 percentage points, 30%) cannot be changed by the user.
- **Changing the payday:** cycle dates change, so reflections saved before the change may not line up with the new cycles.
- **Testing range:** the screens were checked in Chromium-based browsers (Chrome and the built-in browser) at mobile and PC widths, and on a real Samsung Galaxy phone (Samsung Internet). Safari and an iPhone were not tested.

## 6. Final Deployment URL

- **https://oneul-eolma-pink.vercel.app**
- Deployed from the `main` branch of https://github.com/Shin-King04/oneul-eolma; every push redeploys automatically.
