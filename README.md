```text
VintelTool/
|-- frontend/
|   |-- public/
|   |   |-- assets/
|   |   |   |-- icons/
|   |   |   |-- images/
|   |   |   |-- media/
|   |   |   `-- videos/
|   |   |-- deriv-logo.svg
|   |   |-- front-channel.html
|   |   |-- vintel-loader.css
|   |   `-- vintel-loader.js
|   |-- scripts/
|   |   `-- generate-brand-css.js
|   |-- src/
|   |   |-- adapters/
|   |   |-- app/
|   |   |   `-- vintel-theme.scss
|   |   |-- components/
|   |   |   |-- icons/
|   |   |   |   |-- __tests__/
|   |   |   |   |   `-- vintel-tool-icons.spec.tsx
|   |   |   |   `-- vintel-tool-icons.tsx
|   |   |   |-- loader/
|   |   |   |   |-- __tests__/
|   |   |   |   |   `-- chunk-loader.spec.tsx
|   |   |   |   `-- chunk-loader.tsx
|   |   |   `-- trading-view-chart/
|   |   |       `-- trading-view.tsx
|   |   |-- constants/
|   |   |-- external/
|   |   |-- hooks/
|   |   |-- pages/
|   |   |   `-- free-bots/
|   |   |       |-- __tests__/
|   |   |       |   `-- free-bots.spec.tsx
|   |   |       |-- bots/
|   |   |       |   |-- vintel-ov1-even-recovery.xml
|   |   |       |   |-- vintel-ov-1-recovery-even-recovery.xml
|   |   |       |   |-- vintel-ov-1-recovery-even.xml
|   |   |       |   |-- digit-percent-bot.xml
|   |   |       |   |-- digit-streak-bot.xml
|   |   |       |   |-- even-bot.xml
|   |   |       |   |-- even-odd-switch.xml
|   |   |       |   |-- hot-digit-bot.xml
|   |   |       |   |-- odd-bot.xml
|   |   |       |   |-- over-1-under-8.xml
|   |   |       |   |-- over-2-under-7.xml
|   |   |       |   |-- over-3-under-6.xml
|   |   |       |   `-- over-4-under-5.xml
|   |   |       |-- free-bots-data.ts
|   |   |       |-- free-bots.scss
|   |   |       |-- free-bots.tsx
|   |   |       `-- index.ts
|   |   |-- services/
|   |   |-- stores/
|   |   |-- styles/
|   |   |-- translations/
|   |   |-- types/
|   |   |-- utils/
|   |   |-- xml/
|   |   |-- global.d.ts
|   |   |-- main.tsx
|   |   `-- public-path.ts
|   |-- __mocks__/
|   |   |-- fileMock.js
|   |   |-- react-dom-server.js
|   |   |-- styleMock.js
|   |   `-- translation.mock.js
|   |-- .env.production
|   |-- .env.example
|   |-- .gitignore
|   |-- babel.config.js
|   |-- brand.config.json
|   |-- index.html
|   |-- jest.config.ts
|   |-- jest.setup.ts
|   |-- package.json
|   |-- package-lock.json
|   |-- rsbuild.config.ts
|   |-- tsconfig.json
|   |-- vercel.json
|   `-- README.md
`-- backend/
    `-- (not included in this repository)
```

## Vercel deployment

The repository root is the Vercel project root. Use `npm run build` as the build command and `dist` as the output directory; [vercel.json](./vercel.json) also configures the SPA fallback so nested routes load correctly. The project requires Node.js 22.12 or newer.

Add these variables under **Vercel Project → Settings → Environment Variables** and select **Production**:

| Variable | Production value |
| --- | --- |
| `DERIV_APP_ID` | Your Deriv application ID |
| `DERIV_REDIRECT_URL` | Your Vercel production URL, registered as an allowed redirect URI in the Deriv app |
| `DERIV_OAUTH_SCOPE` | `trade` |
| `DERIV_ENV` | `production` |
| `DERIV_REFERRAL_LINK` | Your referral URL |

`DERIV_REDIRECT_URL` should be the exact production callback URL (normally the production origin). If it is unset, the app uses the current origin. The app uses the same redirect URL and OAuth scope when starting and completing authorization. For local configuration, copy `.env.example` to `.env.production.local`; that local file is ignored by Git.

These settings are compiled into the frontend and are public in the browser. Do not put secrets in them. After adding or changing Vercel variables, trigger a new deployment for the values to take effect.
