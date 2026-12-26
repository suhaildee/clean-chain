# Project brief: Clean Chain (iOS)

App name: **Clean Chain**
App Store title: **Clean Chain: Quit Together**
App Store subtitle: **No sugar, no alcohol, with friends**
Owner: Suhail (Sifr Inc.)
Platform: iOS first, built with Expo so Android can follow later.

---

## 1. What we're building

A habit app for giving something up together. You start a challenge like "No sugar for 30 days" or "No alcohol in February", invite your spouse or friends, and every evening each person answers one question: **"Clean today?"**

Each clean day adds a link to your chain. Everyone in the challenge can see each other's chains, and the group also has a shared chain that grows on days when everyone stays clean.

The difference from I Am Sober and similar apps is that this one is built for groups, not people tracking alone. Accountability to people you know does the work. Invites are also how the app spreads.

### Who it's for
Adults who want to cut out sugar, alcohol, junk food, smoking, vaping, social media or a habit they pick themselves, especially around Dry January, Lent, Ramadan or a personal reset. Most will be casual users rather than people in recovery.

### How the app works, day to day
1. You create or join a challenge.
2. At your check-in time you get one notification.
3. You answer "Yes, clean today" or "I slipped."
4. A new link is added to your chain, and you see your group's chains.
5. You come back tomorrow.

The whole check-in should take under 5 seconds.

---

## 2. Version 1 scope

### In
- Onboarding with no account needed for solo use
- Sign in with Apple, required only to create or join a group challenge
- Habit presets, in this order:
  1. No added sugar
  2. No alcohol
  3. No junk food
  4. No social media
  5. No smoking
  6. No vaping (smoking and vaping are separate habits, Dee, Dec 17 2026. Older "No vaping or smoking" challenges keep working.)
  6. Custom habit
- Challenge lengths: 7, 21, 30, 40 days, open-ended, or a custom length (any number from 2 to 365 days, or an end date)
- Daily check-in: one tap, either "Clean today" or "I slipped"
- Personal chains (consecutive clean days) and a group chain (days when every member stayed clean)
- "Days clean" total, plus "money saved" (see section 4)
- Group challenges with an invite link, a member list and everyone's check-in status for today
- A daily local reminder at a time the user picks
- A push notification when a friend joins your challenge
- A paywall with RevenueCat (section 6)
- Settings: change reminder time, restore purchases, delete account, privacy policy, terms
- A safety notice for the alcohol habit (section 8)
- Milestone sharing: share cards for personal and group milestones, sharing to social apps and messages, and one-tap cheers between friends (section 5a)
- Group management, check-in undo and pause, finish screen and history, block and report, data export, referrals (section 5b)

### Out (for later)
- Android release
- Home Screen widgets
- Chat or comments inside challenges
- Money stakes or betting of any kind
- Apple Health sync
- Any web app

---

## 3. Tech stack

- **Expo** (latest SDK) with **TypeScript** and **expo-router**
- **Supabase** for the database, auth (Sign in with Apple) and edge functions
- **RevenueCat** (`react-native-purchases`) for subscriptions, with one entitlement called `pro`
- **expo-notifications** for local reminders and Expo push notifications
- **Universal links** for invites, in the format `https://cleanchain.app/join/[code]`. The domain still needs to be confirmed and bought, so keep it in a config file.
- Local storage (MMKV or SQLite) for solo mode, so the app works without an account
- Bundle ID: `com.sifr.cleanchain`

Ask before adding any dependency that isn't on this list.

---

## 4. Data model (Supabase)

```
profiles          id, display_name, avatar_emoji, timezone, created_at
challenges        id, owner_id, habit_type, custom_label, length_days (null = open; custom lengths are stored here too),
                  start_date, daily_cost (optional, for money saved), invite_code, created_at
challenge_members challenge_id, user_id, joined_at, reminder_time
checkins          id, challenge_id, user_id, date (local date), status ('clean' | 'slipped'),
                  created_at
push_tokens       user_id, token, updated_at
```

- Turn on Row Level Security. A user can only read challenges they belong to and check-ins from those challenges.
- One check-in per user per challenge per local date. Enforce it with a unique constraint.

### Rules
- **Date:** a check-in counts for the user's local date in their own timezone.
- **Late check-in:** you can check in for yesterday until 12:00 noon today. After that, the day is marked "missed".
- **Personal chain:** consecutive "clean" days. A "slipped" day resets it to 0, and a "missed" day resets it too.
- **Group chain:** consecutive days when every member checked in clean. Shown on the challenge screen.
- **Streak freeze (Pro only, Dee, Dec 16 2026):** Pro earns one freeze for every 7 clean days in a challenge, and can hold up to 3 at a time. Spending one turns a missed day into a protected day, and the chain continues. Free users who miss a day see a gentle card that Pro can cover it. Home shows Pro users how many freezes are ready and how many clean days until the next.
- **Slips stay private by default.** The group sees that you checked in, and that your chain reset if you slipped, but not the word "slipped". Users can change this in settings.
- **Money saved (Pro):** only for habits that cost money: alcohol, smoking, vaping, junk food and custom habits. Never for added sugar or social media. During setup a Pro user enters what they usually spend per day, week or month (Dee, Dec 17 2026: a vape is often bought weekly or monthly, cigarettes daily), and can skip that step. Vaping and alcohol start on Week, smoking and the rest on Day. The app turns it into a daily amount (a month is 30.44 days) and shows it back in the period the user chose. It can be changed later on the challenge screen. Money shows in the currency chosen under Settings › Money › Currency (Dee, Dec 18 2026): every ISO currency, with a search, and Automatic (from the phone's region) as the default. Amounts aren't converted: the user enters them in the currency they chose. Free users see it as a Pro feature. When a challenge ends, the app shows how much the user kept and, for a group, how much the whole group kept (everyone's clean days times the daily spend).
- Write unit tests for the chain logic, covering timezones, late check-ins, freezes, group chains and challenges that started mid-week.

---

## 5. Screens

**Opening animation (Dee, Dec 23 2026).** The splash screen shows the logo unlit on near-black. Every cold start, the two links knock together, spark and light up, and the app fades in, in about a second and a half. The first time, before onboarding, a skippable intro of about five seconds plays instead: the camera dives in on the two dark links, the spark lights a whole chain, and the camera follows the light from link to link ("One link." "Then the next.") and pulls back to the lit logo. It plays once. Reduce Motion shows a short fade instead.

**Glow on earned links (Dee, Dec 23 2026).** The same light marks a link being earned, and nothing else: no glow on buttons, settings, stats or slips. On the daily check-in, today's link knocks onto yesterday's on a dark disc, sparks and lights up. On the big milestones, the light runs through the whole chain. When everyone in a group is in for the day, the group card (Home and the challenge page) turns dark, today's link sparks and the light runs along the group's chain; it plays once a day for each group, then stays lit. Reduce Motion shows the lit chain, still.

1. **Welcome:** "Quit something together. One link a day." and a "Start" button.
2. **Pick your habit:** the presets in the order above.
3. **Why are you doing this?** Optional free text, shown back to the user on hard days.
4. **Challenge length:** 7, 21, 30, 40, open-ended, or Custom. Custom opens a picker with a day count (2 to 365, with quick picks like 14, 60, 90, 100 and 365) or an end date, and shows the start and end dates.
5. **Daily cost:** Pro only, and only for habits that cost money. The user can skip it.
6. **Check-in time:** then ask for notification permission, explaining first why it matters.
7. **Solo or with friends:** if "with friends", Sign in with Apple, then share the invite link.
8. **Home:**
   - today's check-in card with two big buttons
   - the user's chain drawn as links, with today's link shown empty until they check in
   - days left in the challenge
   - the user's challenges as a list
9. **Challenge detail:**
   - the group chain at the top
   - members with their chain length and a tick for anyone who checked in today
   - an invite button
   - the progress bar
10. **Check-in done:** a small animation where the new link snaps onto the chain, then "Day 12. Link added." Add a bigger moment at milestones (section 5a), with a prominent "Share your chain" button.
11. **Slip screen:** kind, not preachy. Something like "Chain reset. You made 9 links, and that still counts. Start a new one tomorrow?"
12. **Paywall** (section 6).
13. **Settings.**

### Design
- Clean and calm, with lots of white space, rounded cards and big tap targets.
- The chain is the main visual: simple rounded links in a row that wrap onto new lines.

**Colours:** (superseded by Graphite and lime, see section 12)

| Use | Name | Hex |
|---|---|---|
| Primary (buttons, completed links) | Deep teal | `#0F766E` |
| Accent (today's link, highlights) | Mint | `#34D399` |
| Background | Off-white | `#FAFAF7` |
| Cards | White | `#FFFFFF` |
| Text | Near-black | `#111827` |
| Secondary text | Slate grey | `#6B7280` |
| Slip and reset states | Warm amber | `#F59E0B` |

Never use red for slips. The app shouldn't feel like it's scolding anyone.

**Dark mode:** background `#0B1412`, cards `#13201D`, with the same teal and mint.

**Logo idea:** two rounded chain links joined together in teal and mint. The join forms a subtle tick. It should look clean and simple at small sizes.

**Font:** the iOS system font (SF Pro). Use a rounded weight for big numbers like the chain count.

---

## 5a. Milestone sharing

Sharing milestones is a core part of the app, not an extra. It's how people celebrate, how friends hold each other up, and how the app spreads. Every shared card is a quiet invite.

### Milestones
- **Personal:** days 3, 7, 14, 21, 30, 50, 100 and 365, plus finishing a challenge. Days 7, 30, 100 and 365 (and finishing) get the full celebration: a dark screen where light runs through every link of the chain while the number counts up with it, with a calm line ("One whole week.", "A whole month.", "A hundred days.", "A full year."). Reduce Motion shows the lit chain instead.
- **Group:** the group chain reaching 7, 14, 30 and 100 days, and the whole group finishing a challenge.
- **Money kept (Pro):** $50, $100, $250 and $500, only where money saved is on.

### Screens
1. **Milestone moment:** a big full-screen celebration ("30 days. A full chain.") with "Share your chain" as the main button and "Keep going" as the second.
2. **Share picker:** a live preview of the card, a choice of format (Story 9:16, Square post 1:1, Light card), and toggles for what the card shows: the habit, money kept and friends' names. Then share buttons: Instagram Stories, WhatsApp, Messages, Save image and the iOS share sheet for everything else.
3. **Square post with caption:** the card plus a pre-written caption the user can edit, such as "30 days without added sugar, done with Sara and Omar. One link a day. Who's in for the next one?"
4. **Group milestone:** a shared moment shown to every member at the same time ("7 days. All three of you, every day."), with "Share the group card" and "Send a cheer to the group".
5. **A friend's milestone:** a card on Home ("Sara hit 30 days") with one-tap cheers and the option to reshare their card.

### Cards
- Designed at 1080 x 1920 (story) and 1080 x 1080 (square), using the app's colours, the chain drawing, the big rounded number and the Clean Chain logo.
- Every card carries a short link to `https://cleanchain.app` (from the config file) that opens the app if installed, or the App Store, with "Start your own chain" ready. If the user shares from a group, the link can carry the group's invite code.
- Rendered on the device. No card image is uploaded or stored on a server.

### Cheers
- One-tap preset messages only: "Proud of you", "Keep going", "Inspiring". No free text and no chat, so there's nothing to moderate.
- The friend gets one quiet push notification per cheer, grouped if several arrive.

### Privacy rules for sharing
- Cards never show slips, resets or the word "slipped".
- Money kept and friends' names are off unless the user turns them on in the share picker. A friend's name only appears if that friend has allowed it in settings.
- Nothing is posted anywhere without the user tapping share.

### Data model additions
```
cheers            id, challenge_id, from_user_id, to_user_id, milestone, kind, created_at
milestones        id, challenge_id, user_id (null = group), kind, value, reached_on, created_at
```
Add a profile setting `allow_name_on_friend_cards` (default false). Same Row Level Security rules as check-ins.

### Dependencies to approve
Sharing needs `react-native-view-shot` (to render the card as an image) and `expo-sharing` or `react-native-share` (Instagram Stories needs `react-native-share` and a Facebook App ID). These aren't on the stack list yet, so they need a yes first.

---

## 5b. Groups, check-ins, trust and growth (added Dec 2026)

Dee approved these on Dec 15 2026. Group slips keep working as in section 4.

### Groups
- **Leaving:** any member can leave. Their past days stay in the group's history, and from the day they leave the group chain counts only the members still in it.
- **Removing:** the creator can remove a member, with the same effect as leaving.
- **Ownership:** if the creator leaves, the group passes to the longest-standing member. The group is only deleted when the last member leaves.
- **Paused members:** a member who misses 2 days in a row is shown as "paused" and doesn't count toward the group chain until they check in again. The first missed day still breaks the group chain.
- **Nudges:** one quiet "nudge" a day to a friend who hasn't checked in yet. Preset text only.

### Check-ins
- **Where (Dee, Dec 20 2026):** on Home, the top card is one check-in card per challenge, with that challenge's chain and streak freezes inside it. Swipe sideways between challenges; dots show how many there are, and the money and freeze rows follow the card showing. It opens on the challenge that still needs an answer. The list below shows each challenge's chain and today's state (Answer, ✓ Done, Fresh start). Each challenge's own page has the same Clean / I slipped card too.
- **Undo:** an answer can be undone for 5 minutes. Today's answer can be changed until the noon late check-in cutoff the next day.
- **Travel:** days follow the phone's current local date and time zone, so travelling never creates a double or a missing day.
- **Pause (Pro):** pause a challenge for up to 7 days in a row. Paused days don't count and don't break the chain. Not available for group challenges.
- **Reminders (Dee, Dec 23 2026):** each challenge has its own list of reminder times: one to start with, up to four a day, or none. Free for everyone. Every reminder stays quiet once that day is answered. The day's last reminder, when there is more than one, uses calm copy: "Your 23-day chain is waiting. No rush. You can answer until noon tomorrow." A group's creator can write the group's own words for it (up to 80 characters), used when that group is the only one waiting. This replaces the separate evening reminder (Dec 16 2026); anyone who had it on keeps it as a second time in the list. Settings has one switch for all reminders.

### After a challenge
- **Finish screen (Dee, Dec 26 2026):** when a fixed-length challenge ends, it shows what you did and asks "What's next for you?".
  - **Keep my chain going** (the main choice): no end date, 30 more days or 7 more days. The chain carries on. Days between the end and coming back don't break a solo chain. In a group, only the person who runs it can do this, for everyone; other members can keep going on their own from day 1.
  - **I'm good from here:** a proud ending. Only with a clear yes, one message after a week and one after a month asks "How's it going?". It never names the habit, and starting a new chain from it carries no guilt.
  - **Smaller links:** go again from day 1, a new challenge, and share your recap.
  - **After launch:** "Check in less often", one check-in a week.
  - The chain on these screens sits on a dark card and lights up.
- **History:** past challenges listed in Stats with their length, clean days and longest chain.
- **Stats insights (Dee, Dec 17 2026):** Stats shows one challenge at a time (chips to switch when there are several).
  - **Calendar heatmap (free):** a month grid, Monday first, of clean, slipped, frozen and missed days, with arrows to earlier months.
  - **Money kept over time (Pro, habits with money on):** a growing bar chart of the running total, plus a rough "That's about a weekend away" line. The examples are fixed amounts in the user's own currency, from a coffee (4) to a holiday (2000).
  - **Health milestones (free):** what generally happens after N clean days in a row, with the next one coming up. Every card says it's general information, not medical advice, and links to its source. Where the evidence is soft, the card says "in one study" rather than stating it as fact.
    - Smoking: the NHS quit-smoking timeline.
    - Vaping: nicotine withdrawal only, from Australia's Department of Health, since there is less research on quitting vaping.
    - Alcohol (Dee, Dec 20 2026): NSW Health's timeline (1 day, 1 week, a few weeks, 6 months, long term), with a caution first that heavy daily drinkers should talk to a doctor before stopping.
    - Added sugar: one study (Monell, 2016), where low-sugar foods tasted sweeter after two months and sweet foods about 40% sweeter after three.
    - Junk food: one trial (UCL, 2025), where 8 weeks of mostly unprocessed food meant fewer cravings and more control over them.
    - Social media: a "What's changing for you" card about the mind, not the body, from a University of Bath trial and a JAMA Network Open study (a week off: better wellbeing, less anxiety and low mood, better sleep).
    - Custom habits: no card, since we can't know the habit.
- **Recap card:** a shareable card for the finished challenge. Never shows slips.

### Account and trust
- **Block and report:** from a member's row in a group. Blocking stops their cheers and nudges reaching you. Reports go to Sifr for review.
- **Export:** Settings can export all of your data as a JSON file.
- **18+:** choosing the alcohol, smoking or vaping preset asks the user to confirm they're 18 or older.

### Growth
- **Referrals (Dee, Dec 15 2026):**
  - The inviter earns 1 free month of Pro once 3 friends have each joined through their invite, on new accounts, and stayed clean for 7 days. Granted through a RevenueCat promotional entitlement.
  - The invited friend gets a 14-day free trial of Pro instead of 7 days. This uses a separate RevenueCat offering, `referred`, whose yearly product has a 14-day free trial in App Store Connect.
  - Rewards are capped at 3 months a year, and none are given to users who already have Pro.
- **Review prompt:** once at most, after the 7-day milestone. It first asks "Enjoying Clean Chain?". "Yes!" opens the store's rating prompt (uses `expo-store-review`, approved by Dee). "Not really" opens feedback instead.

### Feedback (Dee, Dec 17 2026)
- **In the app, on iPhone and Android:** Settings has "Report a problem" and "Suggest an idea". The screen offers Bug, Idea or Something else, a note of up to 2,000 characters, and an optional screenshot from Photos (uses `expo-image-picker`, approved by Dee). It works signed in or not.
- **Added automatically:** app version, platform, OS version and phone model, shown to the user before sending.
- **Where it goes:** the `send-feedback` edge function saves each report in the `feedback` table, with screenshots in a private `feedback` storage bucket, at most 5 reports an hour per person or install. Each report is also emailed once `FEEDBACK_EMAIL`, `RESEND_API_KEY` and `FEEDBACK_FROM` are set in Supabase. Dee will choose the address later; until then reports are only saved.
- **Later, not now:** a voting board for feature requests, once there are enough users.

---

## 6. Paywall

Prices are set below the competition on purpose. For reference: I Am Sober Plus is $39.99 a year, QUITTR is $9.99 a month, WeQuit is $6.99 a month or $25.99 a year, and streakmate is $3.99 a month or $29.99 a year.

**Free:**
- 1 solo challenge plus 1 group at the same time. A group you join through an invite counts as your group.
- Up to 3 people in that group, including you
- Personal chain and the basic group chain

**Clean Chain Pro:**
- Multiple groups and challenges at the same time
- Up to 20 people in each group
- Custom habits
- Chain freezes
- Money saved, for habits that cost money (alcohol, smoking, vaping, junk food, custom), with the total you and your group kept when a challenge ends
- Stats (longest chain, total clean days)
- Custom reminder messages
- The Paper app icon. It switches on by itself with Pro, with nothing to pick (Dee, Dec 23 2026). Everyone else has Graphite. iPhone only for now.

**Prices (USD; set them in RevenueCat, not in code, and let Apple handle prices in other countries):**

| Plan | Price | Notes |
|---|---|---|
| Monthly | $2.99 | No trial |
| Yearly | $14.99 | 7-day free trial. This is the plan we push, shown as "$1.25/month". |
| Lifetime | $29.99 | One-time purchase, for people who dislike subscriptions |

**When the paywall shows:**
- At the end of onboarding, with a soft "Skip for now" option and the yearly plan highlighted
- When a free user tries to start a second solo challenge, or start or join a second group
- When a free user tries to add a 4th member to a group
- When a free user taps a Pro feature

**When Pro ends (Dee, Dec 20 2026).** Calm, and nothing is taken away:
- **Nobody loses a chain.** Every streak, check-in and bit of history stays.
- **Extra challenges go on hold.** You keep checking in to one solo challenge and one group. Any others show "On hold": no check-ins and no reminders, and the days neither count nor break your chain. You can switch which one you keep ("Check in to this one instead"), and renewing takes them all off hold. Friends' group chains keep running: a member on hold is left out of the group chain for those days, like a member who left (server: `challenge_members.holds`, `set_on_hold`).
- **Groups over 3 people stay as they are.** Nobody is removed, but nobody new can join until the owner has Pro again (server `join_challenge`, once `enforce_pro_limits` is on).
- **Streak freezes earned with Pro stay usable.** Only clean days before Pro ended earn them, so no new ones (server `use_freeze` checks the same). A running pause ends that day, and the challenge picks up where it stopped.
- **Money kept stops counting but still shows.** The total stays at the day Pro ended ("Your total so far"), and counts again on renewing.
- **The app icon goes back to Graphite**, so Paper always means Pro. iOS shows its own short alert each time the icon changes.
- **One heads-up, one welcome back.** A note 3 days before Pro ends if it won't renew, and one "welcome back" note 14 days after it ended. The paywall then says "Welcome back" and uses a RevenueCat offering named `winback`, if one is set up. No other nagging.
- **Grace period.** Turn on Billing Grace Period (7 days) in App Store Connect, so Pro keeps working while Apple retries a failed payment. Settings shows "Update your payment" during it.
- **Test builds:** turning off the Test Pro switch acts like Pro ending.

**Apple requirements:**
- Restore purchases in both settings and on the paywall
- The subscription terms shown on the paywall
- Links to the privacy policy and terms
- No dark patterns: the close button has to be visible

---

## 7. Copy and tone

Plain, warm and calm. No shame, no hype and no exclamation marks everywhere. Sentences should be short. Use the chain idea in the copy, but don't overdo it.

Examples:
- "Clean today?"
- "Day 12. Link added."
- "Chain reset. 9 links still counts."
- "Sara checked in. Your turn."
- "Your group chain is 6 days long."
- "3 days left. You've got this."

Avoid words like "failure", "relapse", "addict" and "detox". This is a habit app, not a clinic.

---

## 8. Safety (required)

- **Alcohol habit:** during onboarding, show a short notice. It should say that someone who drinks heavily every day can be at risk if they stop suddenly, and should talk to a doctor first. Link to a reputable health resource. Show it once, and keep it available in settings.
- No calorie counting, weight tracking or food logging anywhere in the app.
- Don't make medical claims in the app or in the App Store listing. The one exception is the sourced, general health milestones in Stats (smoking and vaping Dec 17 2026; alcohol, sugar, junk food and social media Dec 20 2026), which quote public-health sources and say they aren't medical advice.
- Account deletion must remove all of the user's data, which Apple requires.

---

## 9. Privacy

- Solo mode stores everything on the phone, with no account.
- Group mode stores only what the group needs: display name, emoji avatar and check-ins.
- No ad SDKs and no selling data. Fill in the App Store privacy label to match.
- For analytics, only basic events with no personal content:
  - `onboarding_complete`
  - `checkin`
  - `invite_sent`
  - `invite_accepted`
  - `milestone_reached`
  - `share_card_opened`
  - `share_completed` (with the destination app only, no content)
  - `cheer_sent`
  - `paywall_view`
  - `trial_start`
  - `purchase`

---

## 10. Build plan (about 3 weeks)

**Week 1: core app**
- Expo project setup, navigation and theme (the colours above)
- Onboarding flow
- Solo challenges with local storage
- Check-in, chain logic and tests
- Local daily reminder

**Week 2: groups and accounts**
- Supabase schema with Row Level Security
- Sign in with Apple
- Create, invite and join a challenge through a universal link
- Challenge detail screen with member chains and the group chain
- Push notification when a friend joins
- Moving solo data into the account when a user signs in

**Week 3: money and launch prep**
- RevenueCat setup and the paywall (monthly, yearly and lifetime)
- Pro feature gating
- Stats screen and chain freezes
- Milestone moments, share cards, cheers and the share picker (section 5a)
- Settings and account deletion
- App icon and splash screen, following the logo idea
- TestFlight build
- App Store screenshots list and privacy label checklist

At the end of each week, give me a short summary of what's done, what's left and anything you need from me.

---

## 11. Definition of done for version 1

- A new user can go from installing the app to their first check-in in under 60 seconds without creating an account.
- Two phones can share an invite link. The second user joins, and both see each other's check-ins and the group chain.
- The chain logic passes all tests, including the timezone, late check-in and group chain cases.
- Buying each of the three plans, restoring purchases and cancelling the subscriptions all work in the App Store sandbox.
- Deleting an account removes all of that user's data.
- No crashes in a TestFlight session covering every screen.

---

## 12. Decisions

### Settled
- **Design direction:** Option A, Daylight (light, calm, card-based), from the screen renders
- **Colour scheme (Dec 2026):** Graphite and lime replaces the teal and mint palette below. Primary (buttons, completed links) near-black graphite `#18181B`; accent (today's link, highlights) lime `#84CC16`; light tint `#F7FEE7`; light chain links on dark cards `#D9F99D`. Background, cards, text, slate and warm amber for slips stay the same. Use graphite, never lime, for text on white, since lime is too light to read. **Chain colours (Dee, Dec 18 2026):** done links and clean days are lime `#84CC16` (`#A3E635` in dark mode), including on dark cards and share cards. Today's link, while it's waiting for an answer, is graphite `#18181B` with a dashed outline (near-white in dark mode). Frozen days stay sky blue `#38BDF8` and dotted. A slip ends the chain, and the old chain shows in amber on the slip screen, never red. Paused days add no link: they're grey in the calendar, with an outline.
- **Custom challenge length:** 2 to 365 days or an end date, available on Free
- **Name:** Clean Chain
- **Colours, font and logo idea:** section 5
- **Prices:** $2.99 a month, $14.99 a year with a 7-day trial, or $29.99 lifetime
- **Preset order:** sugar, alcohol, junk food, social media, smoking, vaping, then custom (smoking and vaping split, Dee, Dec 17 2026)
- **Money saved:** Pro only, and only for habits that cost money (alcohol, smoking, vaping, junk food, custom), entered per day, week or month. Dee, Dec 15 and 17 2026
- **Milestone sharing:** a core v1 feature (section 5a)

### Still for Suhail to confirm before launch
- Reserve "Clean Chain" in App Store Connect
- Buy `cleanchain.app`, or another domain if it's taken, and update the config
- Do a basic trademark search on "Clean Chain"
- Write the privacy policy and terms pages, hosted on the domain

---

## How to work with me

- Read this brief before writing code, and keep it in the repo as `Clean Chain - Project Brief.md`.
- Ask when something is unclear instead of guessing, especially about money, privacy or anything Apple might reject.
- Keep components small, and keep the chain logic in its own tested module.
- Don't hard-code prices, keys, secrets or the domain.
