# Merchant Portal (mobile app)

The mobile version of the **Vaulsys / IllicoCash Merchant Portal** website. Merchants (and their branches, shops and tills) use it on their phone to see their payments and transactions, create payment QR codes, manage terminals and look at their business hierarchy.

It is **one app for iPhone and Android**, written in TypeScript with React Native and Expo. It talks to the same backend as the website (the RAW Middleware "merchant portal" API).

---

## Contents

1. [What the app does](#1-what-the-app-does)
2. [Tech stack](#2-tech-stack)
3. [Getting started](#3-getting-started)
4. [Project structure](#4-project-structure)
5. [How the app works](#5-how-the-app-works)
6. [How to add a screen or an API call](#6-how-to-add-a-screen-or-an-api-call)
7. [Switches and settings](#7-switches-and-settings)
8. [Debugging](#8-debugging)
9. [Building and sharing the app (EAS)](#9-building-and-sharing-the-app-eas)
10. [Known issues and to-dos](#10-known-issues-and-to-dos)
11. [Unused files](#11-unused-files)

---

## 1. What the app does

| Screen | Route (file in `src/app/`) | What it shows | Server endpoint(s) |
|---|---|---|---|
| Login | `/login` (`login.tsx`) | Username + password, English / French switch | `login` |
| Dashboard (Home) | `/dashboard` | Successful / failed amounts per period, donut chart per currency | `getdashboardinformation` |
| Transactions | `/transactions` | Transactions by period (or custom dates) and status, with paging and a details sheet | `searchtransactionlist` |
| Dynamic QR | `/dynamic-qr` | Creates a one-time QR code for one payment (terminal, invoice, amount, currency) | `getterminallist`, `generatedynamicqr`, `getmerchantprofile` |
| Merchant Payment History | `/qr-payment-log` | The QR / mobile payment requests and their status | `getqrpaymentloglist` |
| Static QR (popup) | bottom bar, middle button | The merchant's permanent QR code, with copy / share | `getmerchantprofile` |
| Merchant | `/merchant` | The user's own level of the hierarchy: balances, details, and the branches / shops / tills under it | `getmerchantdetail`, `getmerchantlist`, `getmerchantprofile` |
| Branch / Shop / Till | `/sub-merchant/<id>` | The same view for any level under the user | (same as Merchant) |
| Terminal ID Configuration | `/terminals` | List, add, edit and enable / disable terminals | `getterminallist`, `addterminal`, `updateterminal` |
| My Profile | `/profile` | The logged-in user, appearance (light / dark), Reset PIN, Reset Password, Log Out | `getmerchantprofile`, `logout` |
| Reset PIN | `/reset-pin` → `/update-pin` | Send OTP, then OTP + new PIN | `createotp`, `confirmotp` / `changepin` |
| Reset Password | `/reset-password` → `/update-password` | OTP (dummy for now) + new password | `changepassword` |

**Merchant hierarchy.** A business is organised as **Merchant → Branch → Shop → Till** (type codes 1, 2, 3, 4). A merchant has branches, a branch has shops, and a merchant, a branch and a shop can each have their own tills (cash counters / terminals). A user only sees their **own level and everything under it**. A branch user sees their branches' shops and tills and the *name* of their parent merchant, but can never open the merchant.

**Users vs merchant.** One merchant can have **several users** (logins), set up in the back-office portal. Each user has their own `userid` and username; they share the same `merchantId`, so they see the same business data. *My Profile* shows the person; *Merchant* shows the business.

---

## 2. Tech stack

| What | Used for |
|---|---|
| [Expo](https://docs.expo.dev) SDK 58, React Native, TypeScript (strict) | The app itself, for iOS and Android from one code base |
| [Expo Router](https://docs.expo.dev/router/introduction/) | Navigation. **Every file in `src/app/` is a screen** (file-based routing, typed routes on) |
| [React Native Paper](https://callstack.github.io/react-native-paper/) | Buttons, inputs, dialogs, menus, popups |
| `expo-secure-store` | Saves the login session and the light / dark choice on the phone, encrypted |
| `react-native-qrcode-svg`, `react-native-svg` | QR codes and the dashboard donut chart |
| `react-native-paper-dates` | The calendar popup on Transactions |
| `crypto-js` | Encrypting the PIN (Triple DES), the same way as the website |
| `expo-symbols` | Icons (SF Symbols on iOS, Material Symbols on Android) |
| `@expo-google-fonts/montserrat` | The Montserrat font |
| `expo-dev-client` | Development builds (see below) |

React Compiler is switched on (`app.json` → `experiments.reactCompiler`).

---

## 3. Getting started

### 3.1 What you need

- **Node.js** (current LTS) and **npm**.
- **The office network or VPN.** The server is on the internal network (`192.168.100.115:8010`). Your computer *and* your phone must be able to reach it.
- **For iPhone:** a Mac with **Xcode**, and an iPhone or the iOS Simulator.
- **For Android:** **Android Studio** (Android SDK + an emulator), or an Android phone with USB debugging.
- **The two secret keys** for `.env.local` (ask your senior; they are the same keys the website uses).

### 3.2 Install

```bash
git clone https://github.com/rzjaffery/MerchantPortal.git
cd MerchantPortal
npm install
```

### 3.3 Create `.env.local`

Create a file named `.env.local` in the project folder (next to `package.json`):

```bash
EXPO_PUBLIC_API_ENCRYPT_KEY=<the encryptkey the server expects in every request>
EXPO_PUBLIC_PIN_ENCRYPT_KEY=<the 32-character key used to encrypt PINs>
```

- **Never commit this file.** It is already in `.gitignore` (`.env*.local`).
- Without `EXPO_PUBLIC_API_ENCRYPT_KEY` every request fails, usually with code **75 "Invalid Transaction Source"**.
- Without `EXPO_PUBLIC_PIN_ENCRYPT_KEY`, Reset PIN fails.
- After changing `.env.local`, restart Expo with a cleared cache: `npx expo start -c`.

### 3.4 Run the app

This project uses a **development build** (`expo-dev-client`), not the Expo Go app. The first time on each platform, build and install it:

```bash
npx expo run:ios        # Mac only: builds and opens the iOS app (Simulator or a connected iPhone)
npx expo run:android    # builds and opens the Android app (emulator or a connected phone)
```

After that, day to day, start the development server and open the installed app:

```bash
npx expo start          # add -c to clear the cache
```

The phone and the computer must be on the same network. Code changes appear on the phone straight away.

### 3.5 Log in

Use a test merchant account from the back office (ask your senior). Remember that **an account can only be logged in in one place at a time**. Logging in from the website, Postman or another phone logs the app out (and the other way round).

To try the screens without the server, set `USE_DEMO_API = true` in `src/constants/api.ts` and log in with the demo account in `src/services/auth/demoAuthService.ts`. Most screens other than login still need the real server.

### 3.6 Before you commit

```bash
npx tsc --noEmit        # type check: must show no errors
npx expo lint           # lint
```

---

## 4. Project structure

Every source file starts with a comment explaining what it does, where it is used and which server endpoint it calls. **Read those headers first.**

```
MerchantPortal/
├── app.json              App name, bundle ID, icons, iOS network exception for the test server, plugins
├── eas.json              EAS build profiles (development, preview, production)
├── .env.local            Secret keys (you create it; never committed)
├── assets/               Icons, splash image, logo
├── ios/                  Generated by "npx expo run:ios" (not committed; never edit by hand)
└── src/
    ├── app/              SCREENS. One file = one screen = one route (Expo Router)
    │   ├── _layout.tsx       Root: providers, the screen list (Stack), login protection, bottom bar
    │   ├── index.tsx         "/" sends you to /dashboard or /login
    │   ├── login.tsx, dashboard.tsx, transactions.tsx, dynamic-qr.tsx, qr-payment-log.tsx,
    │   │   merchant.tsx, terminals.tsx, profile.tsx, reset-*.tsx, update-*.tsx
    │   └── sub-merchant/[id].tsx   A branch / shop / till; [id] = the ID in the address
    ├── components/       PIECES OF SCREENS, reused
    │   ├── common/           AppHeader (top bar), AppDrawer (burger menu), BottomNavBar,
    │   │                     AppButton, AppInput, AppCard, ProfileAvatar, OtpRequestScreen
    │   ├── dashboard/        Donut chart, currency switch, static QR popup
    │   ├── merchant/         MerchantNodeView: the shared Merchant / Branch / Shop / Till view
    │   └── terminals/        Add / Edit Terminal popup
    ├── context/          SHARED STATE every screen can read (React Context)
    │   ├── AuthContext.tsx         useAuth(): who is logged in, signIn, signOut
    │   ├── LanguageContext.tsx     useLanguage(): t('key'), English / French
    │   ├── ThemeContext.tsx        useAppTheme(), useThemedStyles(): light / dark colours
    │   ├── DrawerContext.tsx       useDrawer(): open the burger menu
    │   └── MerchantTreeContext.tsx useMerchantTree(): the branch / shop / till tree
    ├── services/         TALKING TO THE SERVER. One folder per feature
    │   ├── api/apiClient.ts        postToMerchantApi(): the only function that calls the server
    │   └── auth/, dashboard/, transactions/, dynamicQr/, qrLog/, profile/,
    │       merchants/, terminals/, credentials/
    ├── types/            TypeScript shapes: the server's answers and the app's own data
    ├── constants/api.ts  Server address, keys from .env.local, switches
    ├── theme/            Colours (light + dark), sizes, fonts, Paper theme
    ├── i18n/translations.ts  Every text, in English and French
    └── utils/            Date formats, merchant type names, PIN encryption
```

**The rule of thumb:** screens (`src/app/`) show things and react to taps; services (`src/services/`) talk to the server and convert the answers; `types/` describes both. Screens never call `fetch` themselves.

---

## 5. How the app works

### 5.1 App start

1. `src/app/_layout.tsx` loads the fonts, then wraps everything in the providers:
   `ThemeProvider → LanguageProvider → AuthProvider → MerchantTreeProvider → DrawerProvider → PaperProvider`.
2. `AuthContext` reads the saved session from the phone (`services/auth/sessionStorage.ts`).
3. `src/app/index.tsx` sends the user to `/dashboard` (logged in) or `/login`.

### 5.2 Login, session and logout

- **Login** (`AuthContext.signIn` → `services/auth/authService.ts`) calls `login` and gets a **token** and the user's `userid` and `merchantId`. The session is saved on the phone (encrypted), so the user stays logged in after closing the app.
- **Every later request** sends `username`, `token` (the session token) and usually `userid` / `merchantid`, plus `encryptkey`.
- **Session expired:** when the server answers **1006** ("LogIn Denied", e.g. after a login somewhere else), `apiClient.ts` tells `AuthContext`. That clears the session, and the user is sent to Login with a "session expired" message.
- **Logout** calls `logout` on the server, then always clears the phone.

### 5.3 Talking to the server

All requests go through **`postToMerchantApi(endpoint, body)`** in `src/services/api/apiClient.ts`:

- POST, JSON, to `API_BASE_URL/<endpoint>` (`src/constants/api.ts`).
- **The service must put `encryptkey: API_ENCRYPT_KEY` in the body itself.** `apiClient` does not add it.
- Key names must match the server exactly (all lowercase, e.g. `merchantid`, `parentid`).
- The server always answers HTTP 200 with a **`respcode`** inside:

| Code | Meaning | What the app does |
|---|---|---|
| `00`, `1000` | Success | Returns the answer |
| `1006` | Login denied / session ended | Signs the user out |
| `71` | No records | Treated as an empty list by the screens that expect it |
| `46` | "Oops something went wrong" | Usually a missing or wrong field in the request |
| `75` | "Invalid Transaction Source" | Usually a missing or wrong `encryptkey` |
| anything else | Error | `ApiError` is thrown with the server's message (`respcodedesc`) |

- **Money arrives in cents** (`1085444` = 10,854.44). The mappers divide by 100.
- **Dates** are usually `yyyyMMddHHmmss` (`20261120105130`); see `src/utils/dateTime.ts`.

### 5.4 Navigation

- **Stack:** screens open on top of each other; Back returns. Every screen is listed in `_layout.tsx`.
- **Login protection:** `Stack.Protected` in `_layout.tsx` lets logged-out users open only Login, and sends logged-in users away from it.
- **Burger menu** (`components/common/AppDrawer.tsx`): opened from the top bar's menu icon. Items without a route show "Soon".
- **Bottom bar** (`components/common/BottomNavBar.tsx`): Home, Transactions, Static QR (popup), Payments, Dynamic QR. It is shown only on those screens.
- Both menus follow the same rule, so **Back always leads to Home**: from Home a screen opens on top; from another menu screen it replaces it; Home closes everything above it.
- **Merchant hierarchy:** `/merchant` shows the user's own level; tapping a branch / shop / till opens `/sub-merchant/<id>`, the same view one level down (`components/merchant/MerchantNodeView.tsx`).

### 5.5 Merchant hierarchy data

`services/merchants/merchantTreeService.ts` builds the tree once per login and keeps it in `MerchantTreeContext`:

- It calls **`getmerchantdetail`** (the user's level, its tills and their status) and **`getmerchantlist`** (branches and shops with their `parentid`) together and merges them by ID.
- **The type comes from the ID prefix first** (`merch…` 1, `brnch…` 2, `shop…` 3, `tills…` 4), because the server sometimes sends a till again as a branch.
- **Parents follow the rules:** a branch only under a merchant, a shop only under a branch, a till under a merchant, branch or shop.
- Only the user's own level and what is under it is kept; the parent is kept as a name only.
- Balances of each level come from `getmerchantprofile`.
- In development, `[MerchantTree] Server data issue: …` lines in the terminal show data the server sends inconsistently.

### 5.6 Look and language

- **Colours:** never type colours in a screen. Use `const { colors } = useAppTheme()` and build styles with `const styles = useThemedStyles(createStyles)`, so the screen follows light / dark mode. Sizes come from `theme/metrics.ts`, fonts from `theme/typography.ts`.
- **Texts:** never type text in a screen. Add a key to **both** `en` and `fr` in `src/i18n/translations.ts`, then use `t('yourKey')`.

---

## 6. How to add a screen or an API call

### 6.1 A new screen

1. **Create the file** in `src/app/`, e.g. `src/app/settlements.tsx`. Its route is `/settlements`. Start from a similar screen (e.g. `transactions.tsx` for a list), and keep the header comment format.
2. **Register it** in `src/app/_layout.tsx`, inside the logged-in `Stack.Protected`:
   ```tsx
   <Stack.Screen name="settlements" options={tabScreenOptions} />
   ```
3. **Add it to the menu** in `src/components/common/AppDrawer.tsx` (`menuItems`), with `route: '/settlements'`. To also put it in the bottom bar, add it to `TABS` in `BottomNavBar.tsx`. Keep 5 items or fewer.
4. **Add its texts** to `src/i18n/translations.ts` (English and French).
5. Use `AppHeader` with `leftIcon="menu"` and `onLeftPress={openDrawer}` (or `leftIcon="back"` for a screen opened from another screen).
6. Restart with `npx expo start -c` so typed routes pick up the new route.

### 6.2 A new API call

1. **Types** in `src/types/<feature>.ts`: the answer as the server sends it (extends `ApiResponse`) and the shape the screen will use.
2. **Service** in `src/services/<feature>/<feature>Service.ts`:
   ```ts
   const response = await postToMerchantApi<MyApiResponse>('endpointname', {
       username,
       token,
       userid: userId,
       merchantid: merchantId,
       encryptkey: API_ENCRYPT_KEY,
   });
   ```
   Convert the answer (cents → amounts, dates, null → '') before returning it.
3. **Screen:** get `username`, `accessToken`, `user.id` and `user.merchantId` from `useAuth()`, call the service, and show loading, error (`error.message`) and empty states.
4. **Check in the terminal:** `[API] endpointname sending {...}` and `[API] endpointname -> <code>`. Compare with the same request in Postman.

---

## 7. Switches and settings

All in `src/constants/api.ts`:

| Setting | Meaning |
|---|---|
| `API_BASE_URL` | Server address. If it changes, also update the iOS network exception in `app.json` (`ios.infoPlist.NSAppTransportSecurity`), because the test server uses plain `http`. |
| `USE_DEMO_API` | `true` = demo login without the server |
| `USE_DUMMY_OTP` / `DUMMY_OTP` | `true` = no SMS; the OTP is always `DUMMY_OTP` (`123456`). Set `false` when the server's OTP works. |

Other settings worth knowing:

- `src/services/dynamicQr/dynamicQrService.ts`: the switches at the top (to confirm against the website's request).
- `src/components/common/BottomNavBar.tsx`: "Easy settings" for the bar's look, and `TABS` for its buttons.
- `NO_RECORD_CODES` at the top of the list screens / services: codes meaning "nothing found".

---

## 8. Debugging

- **Expo terminal logs (development only):**
  - `[API] <endpoint> sending {...}`: every request, with passwords, tokens, keys, PINs and OTPs hidden.
  - `[API] <endpoint> -> <code> <message>`: every answer.
  - `[Transactions] first row fields: …`, `[Terminals] first row fields: …`, `[MerchantTree] "<list>" item fields: …`: the field names the server really sends, to compare with `src/types/`.
- **Compare with Postman:** send the same body (from the `[API] … sending` line) in Postman. Remember that logging in from Postman logs the app out.
- **"No connection to the server":** check the office network / VPN on both the computer and the phone.
- **Strange errors after changing `.env.local` or adding a screen:** `npx expo start -c`.
- **After adding a package with native code:** rebuild with `npx expo run:ios` / `npx expo run:android`. Always add packages with `npx expo install <package>` so the version matches the Expo SDK.

---

## 9. Building and sharing the app (EAS)

The app is built in the cloud with [EAS Build](https://docs.expo.dev/build/introduction/) (`eas.json`):

| Profile | Use |
|---|---|
| `development` | A development build for testers who run `npx expo start` |
| `preview` | An internal build to share with testers |
| `production` | Store builds; the build number goes up automatically |

```bash
npx eas-cli@latest build --platform android --profile preview
npx eas-cli@latest build --platform ios --profile preview
```

- Testers open the link EAS gives to install an internal build. For an Android file that installs directly on a phone (`.apk`), add `"android": { "buildType": "apk" }` to the `preview` profile in `eas.json`.
- **iOS builds for other people's iPhones need a paid Apple Developer account** (for signing and TestFlight). Without one, an iPhone can only run the app installed from Xcode with `npx expo run:ios --device`.
- App identity: name **MerchantPortal**, iOS bundle ID **com.vaulsys.merchantportal**, version in `app.json`.

---

## 10. Known issues and to-dos

**Backend (reported to the backend team):**

- **`getmerchantprofile` needs no login.** It returns a merchant's details and balances from just a `merchantid` and the `encryptkey`, which is bundled in the app. The app only asks for IDs inside the user's own tree, but the server should require `username` + `token` and check the ID belongs to the user.
- **Two tills are also sent as branches.** `tills0000000000000874` and `tills0000000000000875` come back in `merchantInformationList` with `merchanttype` 2. The app shows them as tills (by their ID prefix).
- **No OTP for passwords.** Reset Password uses a dummy OTP until the backend adds one.
- **SMS OTP not set up yet**, so `USE_DUMMY_OTP` is `true`.

**App:**

- The language choice is not saved; the app always starts in English.
- `dynamicQrService.ts`: a few request fields are guesses from Postman and should be confirmed against the website.
- Not built for mobile yet (shown as "Soon" or commented out in the menu): Wallets and Accounts, wallet push / pull approvals, bulk payments, Update Status / Wallet Transfer on the Merchant screens, payment by mobile number.

---

## 11. Unused files

These files are not used by the app. Most are left over from the Expo starter template, and some were replaced by newer code. Each one says so in its header comment. They can be deleted after checking with the team:

```
src/components/animated-icon.tsx            (Expo template)
src/components/animated-icon.web.tsx        (Expo template)
src/components/app-tabs.tsx                 (Expo template)
src/components/app-tabs.web.tsx             (Expo template)
src/components/external-link.tsx            (Expo template)
src/components/hint-row.tsx                 (Expo template)
src/components/themed-text.tsx              (Expo template)
src/components/themed-view.tsx              (Expo template)
src/components/web-badge.tsx                (Expo template)
src/components/ui/collapsible.tsx           (Expo template)
src/constants/theme.ts                      (Expo template)
src/hooks/use-color-scheme.ts               (Expo template)
src/hooks/use-color-scheme.web.ts           (Expo template)
src/hooks/use-theme.ts                      (Expo template)
scripts/reset-project.js                    (Expo template; "npm run reset-project" would move the app's code away, do not run it)
src/services/auth/auth.types.ts             (empty)
src/components/common/DropdownField.tsx     (old Merchant screen)
src/components/merchant/SubMerchantCard.tsx (old Merchant screen)
src/services/merchants/subMerchantService.ts (replaced by merchantTreeService.ts)
src/types/subMerchant.ts                    (replaced by merchantTree.ts)
src/components/terminals/TerminalCard.tsx   (replaced by the rows in app/terminals.tsx)
src/components/dashboard/BranchChartCard.tsx (planned, never used)
```

`AGENTS.md` holds instructions for AI coding assistants working on this project.
