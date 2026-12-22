# roback Cloudflare starter

This starter contains:
- Cloudflare Pages static demo site
- Cloudflare Worker OAuth 2.0 callback using PKCE
- Cloudflare D1 schema for temporary OAuth state and linked Roblox identities

## Important
- Never commit Roblox Client Secret, Discord Bot Token, or any API key.
- Configure secrets in Cloudflare Worker settings.
- The OAuth redirect URL must exactly match the URL registered in Roblox Creator Dashboard.
- This is a development starter. Review it, test it, and adapt it before public production use.
- The demo currently links a Roblox identity to a browser-generated demo session. It does not yet link a Discord user. Discord binding will be added in the next stage.

## Files
- `public/`: Pages static website
- `worker/`: Worker API and OAuth flow
- `worker/schema.sql`: D1 database schema

## Deploy overview
1. Create a Cloudflare Pages project connected to this GitHub repository.
2. Set the Pages build output directory to `public`. No build command is needed.
3. Create a Cloudflare Worker from `worker/src/index.js`.
4. Create a D1 database and execute `worker/schema.sql`.
5. Bind the D1 database to the Worker as `DB`.
6. Add Worker variables/secrets:
   - `ROBLOX_CLIENT_ID` (variable)
   - `ROBLOX_CLIENT_SECRET` (secret)
   - `ROBLOX_REDIRECT_URI` (variable; exact Worker callback URL)
   - `SITE_URL` (variable; Pages URL)
7. Register the exact `ROBLOX_REDIRECT_URI` in Roblox Creator Dashboard.
8. Set the website's API base URL in `public/config.js` to the deployed Worker URL.

Do not use localhost for the production callback. Use the deployed HTTPS Worker URL.

## OAuth scopes
This starter requests only `openid profile`. Do not request extra scopes unless the app currently needs them and Roblox approves them.
