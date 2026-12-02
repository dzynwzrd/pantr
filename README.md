# PanTree

An intelligent, zero-friction grocery inventory and restock prediction app.
Snap a receipt, and PanTree reads it, tracks your pantry, learns how fast you use things, and stages your next restock.
It runs at Level 2 AI autonomy: the AI proposes, you approve.

Built with [Expo](https://expo.dev) (React Native) for iOS and Android, and Claude for reading receipts.

---

## Run it on your phone

You need:
- **Node.js** (LTS) on your laptop: https://nodejs.org
- The free **Expo Go** app on your phone (App Store / Play Store)
- An **Anthropic API key**: https://console.anthropic.com (billed separately from a Claude plan; a few dollars of credit covers testing)
- Your phone and laptop on the **same Wi-Fi**

### First time

1. Get the code onto your laptop. Easiest: in **GitHub Desktop**, File → Clone repository → `dzynwzrd/pantree`.
2. Open a terminal **in the project folder**.
   - Mac: right-click the folder in Finder → *New Terminal at Folder*.
   - Windows: open the folder, click the address bar, type `cmd`, press Enter.
3. Install packages (one time, takes a minute):
   ```
   npm install
   ```
4. Add your API key: make a copy of `.env.example`, name it `.env`, and paste your key after `ANTHROPIC_API_KEY=`.
   The `.env` file is ignored by git, so your key never goes to GitHub.

### Every time

```
npx expo start
```

A QR code appears in the terminal.
- **iPhone:** scan it with the Camera app.
- **Android:** scan it from inside Expo Go.

The app opens in Expo Go. Code changes reload on your phone automatically.

> No key or no Wi-Fi at the demo? Tap **Try a sample receipt** on the Scan screen. It runs the full flow with built-in sample data.

### If something breaks

- **Phone can't connect:** run `npx expo start --tunnel` instead (works across networks).
- **"Missing ANTHROPIC_API_KEY":** check the `.env` file name and key, then stop (Ctrl+C) and restart `npx expo start`.
- **Weird errors after pulling new code:** run `npm install` again.

---

## What's in the app

| Screen | What it does |
| --- | --- |
| **Scan** | Upload a receipt or cart screenshot, or take a photo. While Claude reads it, status lines step through the four stages; then item cards land one at a time. Each item is its own card: **swipe right to keep** (it goes into your pantry and shows up in the Cart), **swipe left to delete** (with Undo). Low-confidence reads get a **Review needed** tag; every card has a Perishable / Pantry / Household toggle. |
| **Cart** | Items running out soon, staged automatically, as separate cards. **Swipe left to skip** an item this haul, **swipe right** on a Later item to add it early (both with Undo). **In-store list** lets you check items off; **Digital cart** has **Export Cart** (share sheet). Long-press an item to fix its tag or remove it. |
| **Profile** | Optional dietary preferences (allergies, diets). Off by default, never inferred. Conflicting items get flagged at scan time and in the cart. |

**Restock prediction:** the gap between repeat purchases of the same item becomes its usage rate (recent gaps weigh more). With only one purchase, PanTree uses Claude's estimate and labels it "AI estimate".

## How it fits together

```
src/
  app/
    _layout.tsx        tabs + fonts
    index.tsx          Scan screen
    cart.tsx           Restock cart
    profile.tsx        Preferences
    api/parse+api.ts   server route: sends the photo to Claude (API key stays here, never in the app)
  components/          UI pieces (cards, buttons, toggles)
  lib/
    store.tsx          pantry + preferences, saved on the phone
    predict.ts         restock prediction
    sample.ts          sample receipt for demos
  constants/theme.ts   colors and fonts (Epilogue), matching the deck
```

## Not built yet

- Cross-store price comparison (needs store price data)
- Accounts and cloud sync (data lives on the phone for now)
- App Store / Play Store builds (use EAS Build when ready)
