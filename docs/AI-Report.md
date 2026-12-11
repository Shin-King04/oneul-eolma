# AI-Assisted Development and Deployment Report — Oneul-eolma (오늘얼마)

| Item | Details |
|---|---|
| Author | Donghyun Shin (신동현) / 20230613 |
| Course | Introduction to AI Programming — Assignment 3 |
| Deployment URL | https://oneul-eolma-pink.vercel.app |
| GitHub repository | https://github.com/Shin-King04/oneul-eolma |

---

## 1. AI Tool Used

**Claude Code** (the Code tab of the Claude desktop app, model: Claude Opus 5.5). I used it as one workflow: discussing the plan → writing the PRD → writing the code → checking the screens in its built-in browser → running Node.js tests → committing with Git.

## 2. Tasks I Asked AI to Help With

| Stage | What I asked the AI to do | What I did |
|---|---|---|
| Planning | Analyze the rubric; ask me questions to make my idea concrete | Chose the topic and users; decided the core ideas (my own payday, planned expenses, reflection quiz, coach tone, conversion unit) |
| PRD | Organize my decisions into the 9 required sections | Personas and scenario from my own experience and real amounts; priorities; final review |
| Implementation | Write the HTML/CSS/JavaScript code and the tests | Checked the screens, asked for features and changes, reviewed the rules for edge cases |
| Verification | Check mobile and PC screens and find bugs | Confirmed each problem and decided how to fix it |
| Deployment | Push to GitHub, guide the Vercel deployment, draft the README | Confirmed the accounts and deployed |

## 3. Representative Prompts

The prompts were in Korean. Each is quoted as written, with an English translation.

### Prompt 1 — My own payday instead of the 1st of the month
> "우리 학교 학생들은 매달 생활지원비를 받는데, 매달 21일에 받는단 말야. 이것처럼 사람마다 급여 받는 날이 다르니까, 개인이 직접 1달 기준일을 정할 수 있게 하는게 좋을 것 같아."
>
> *"Students at my school get a living allowance every month, on the 21st. Since people get paid on different days like this, I think each person should be able to set their own monthly start day."*

Result: the AI first counted a month from the 1st. I changed it to a **payday the user sets (1–31)**, which became the main difference from other budgeting apps.

### Prompt 2 — A conversion unit the user can change
> "학식 한끼 가격 5000원으로 해도 되는데, 나 같은 경우는 학식도 공짜거든. 그래서 이런건 자기가 금액 수정할 수 있게 해줬으면 좋겠어. 구독료는 AI나 OTT 그런거 대충 해서 5만원? 정도로"
>
> *"Using ₩5,000 for a cafeteria meal is fine, but for me cafeteria meals are free. So I'd like people to be able to change this amount themselves. For subscriptions, AI and OTT services, roughly ₩50,000."*

Result: the fixed "N cafeteria meals" conversion became a **conversion unit with an item and price the user sets** (F12-1).

### Prompt 3 — Card integration or a reminder
> "혹시 카드 연동하는게 구현하는게 매우 힘들까? 힘들다면 쓸때마다가 아니라 하루의 마무리 쯤에 오늘의 지출을 기록하라는 리마인더를 한번씩 보내는 것도 좋을 것 같아. 우선 카드 연동이 구현 쉬운지 또는 rubric 기준에 좋은 영향을 끼치는지 판단해서 말해줘."
>
> *"Would card integration be very hard to build? If so, instead of every payment, it might be good to send a reminder once at the end of the day to record today's spending. First, judge whether card integration is easy to build and whether it helps under the rubric."*

Result: card integration needs approval from financial institutions and a server, so I left it out (PRD Non-goals) and built my reminder idea instead: **a daily phone-calendar event and a notice for days with no records** (F19).

### Prompt 4 — Reviewing the avatar
> "아바타가 각 카테고리별로 하나씩 만들어져있는거야? 너는 아바타에 대해서 어떻게 생각해?"
>
> *"Is there one avatar made for each category? What do you think about the avatar?"*

Result: the AI's first avatar used the category with the most spending, so it was almost always "food", and the budget status was hard to see. Of the three improvements the AI suggested, **I chose two**: the category that grew the most since the last cycle, and a face showing the budget pace.

### Prompt 5 — Questioning a feature
> "근데 F14는 왜 필요한거지?"
>
> *"But why do we need F14?"*

Result: the only reason for keeping the spending-type test (F14) was that it was already in the menu. It did not use the user's records, so I **removed the test and its page**, and the site became 3 complete pages.

## 4. What I Modified or Improved

Besides the changes in the prompts above:
- **Planned expenses:** from my own experience of a trip booking taking a large sum at once, I added planned expenses that are set aside from the start and never subtracted twice when paid.
- **Starting mid-cycle:** testing showed that the first version divided the whole budget by the days left (₩53,120 a day, only 3% of the budget used). I added "the money left now" to the setup wizard, which gave ₩28,120 a day and 47% used.
- **Avatar design:** emoji only, no drawn characters, and a face instead of a body-shape change, which could read as mocking.
- **Past dates:** records can be added up to 1 year back, because a forgotten expense may come to mind later.
- **Rules where I adopted the AI's numbers after review:** for the reflection quiz I set the direction (ask about large expenses and heavy-spending days), and the AI suggested the exact numbers (1.5 times the daily budget, 2 days, counting only the amount over the budget). The AI also suggested how the report treats planned expenses and compares a cycle in progress. I reviewed these rules and kept them.

## 5. Bugs, Errors, and Limitations

**How I checked:** 77 Node.js tests (`node --test tests/`), including the PRD scenario numbers (₩19,350 a day; ₩19,050 after going ₩3,000 over) and whether the report matches the Home calculation; every page at 375px and PC widths; the whole first visit on the deployed site in a Chrome profile with no saved data (no console errors); and a real Samsung Galaxy phone (Samsung Internet). I recorded 25 problems with their causes and fixes in the planning notes (`docs/기획-결정-기록.md`, Korean). Examples:

| Problem | Cause | Fix |
|---|---|---|
| On mobile, the bottom tab bar covered the logo | `backdrop-filter` on the header changed what the fixed tab bar was positioned against | Removed `backdrop-filter` |
| The app stopped on saved data of the wrong shape (`expenses.filter is not a function`) | Data read from localStorage was not checked | Check the shape and fall back to the default |
| Korean grammar errors such as "저축 목표을" | The object particle was fixed as "을" | A function picks the particle by the last syllable |
| "17 days with ₩0 spending" for a user who started mid-cycle | Days before setup and today were counted | Count only from the setup day to yesterday |
| The expected Vercel address was someone else's site | The name was already taken | Used the real address from Vercel's domain settings |
| The sample reflection showed amounts in ₩1 units | It rounded the daily budget differently from the report | Used the report's ₩10 rounding |

**Limitations**
- Data stays in one browser: it is not shared between devices, and clearing browser data deletes it (backup was left out of scope).
- Expenses are entered by hand (card import needs approval and a server), and the calendar reminder also arrives on days already recorded.
- "Delivery King" relies on the word "배달" (delivery) in memos, and Quick Record has no memo.
- The thresholds (1.5 times, 5 percentage points, 30%) cannot be changed by the user.
- Changing the payday can misalign reflections saved before the change.
- Safari and an iPhone were not tested.

## 6. Final Deployment URL

**https://oneul-eolma-pink.vercel.app** — deployed from the `main` branch of https://github.com/Shin-King04/oneul-eolma; every push redeploys automatically.
