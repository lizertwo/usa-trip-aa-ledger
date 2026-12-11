# Cloudflare Workers deployment

This deployment uses Cloudflare Access to authenticate users, D1 for the shared ledger, and a server-side OpenAI API secret for photo recognition. The public repository contains an empty ledger.

1. Create a D1 database named `usa-trip-aa-ledger` in the destination Cloudflare account and copy its database ID.
2. Connect the GitHub repository to Workers Builds. Use the Worker name `usa-trip-aa-ledger`, root directory `/`, build command `npm run build`, and deploy command `node scripts/deploy-cloudflare.mjs`. Set `LEDGER_D1_ID` to the D1 database ID in the **build** variables before starting the build. The deploy command applies D1 migrations before deploying.
3. In Zero Trust, enable Access for the Worker's hostname and configure an Allow policy for the two individual email addresses, using an identity provider such as one-time PIN. Remove any broader Allow or Bypass policies. Keep preview URLs disabled. Note the Access team name (the part before `.cloudflareaccess.com`) and application Audience (AUD) tag.
4. In Worker **Settings → Variables and Secrets**, set runtime variables `ACCESS_TEAM_NAME` and `ACCESS_AUD`. Set `LEDGER_MEMBER_EMAILS` to the comma-separated emails of the two authorized users, and set `OPENAI_API_KEY` as a **Secret**. Keep these values out of GitHub.
5. Verify authorized and unauthorized sign-in, shared ledger changes, receipt upload and recognition, and each currency's settlement. Enter the initial private expense through the ledger itself.

The application denies access until the Access assertion is cryptographically verified and its email matches the runtime allowlist. The Worker endpoint may exist before configuration, but the ledger routes fail closed.
