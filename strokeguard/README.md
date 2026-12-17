# StrokeGuard app

The browser half of this repo. Six questions, a calibrated stroke risk, and the contribution of each answer. The estimate runs in TypeScript on the page.

```bash
npm install
npm run dev
npm test
```

Optional accounts: copy `.env.example` to `.env.local`, create a Supabase project, and run `supabase/migrations/0001_init.sql`. With those variables empty, sign-in stays hidden and the check still works.

The model JSON is produced by [`../stroke-risk-app`](../stroke-risk-app). Deploy with the Vercel root directory set to `strokeguard`. See the [root README](../README.md) for the numbers and the limits.

Not a medical device.
