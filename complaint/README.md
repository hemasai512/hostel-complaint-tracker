## Deployment

The Render service hosts the API, not the React page. Its `/` endpoint reports API health. Production frontend requests use Vercel's same-origin `/api/*` rewrite to proxy to Render, keeping session cookies first-party. `FRONTEND_URL` should still match the public Vercel origin for CORS. The frontend's `../frontend/vercel.json` contains the API rewrite.

Do not set `VITE_API_URL` in Vercel; production uses the same-origin `/api` rewrite. Local development defaults to `http://localhost:8080`.

Only the account with email `admin@hostel.com` and database role `ADMIN` can access admin features. Other accounts remain students even if their database role is set to `ADMIN`.

### Login sessions

The API uses an HttpOnly session cookie with a seven-day idle timeout and cookie lifetime by default. For local HTTP development, the defaults (`SESSION_COOKIE_SECURE=false`, `SESSION_COOKIE_SAME_SITE=lax`) work with the Vite and Spring Boot localhost origins.

For the separately hosted Vercel and Render origins, set these Render environment variables:

```text
SESSION_COOKIE_SECURE=true
SESSION_COOKIE_SAME_SITE=none
```

Keep `FRONTEND_URL` set to the exact Vercel origin. Sessions are held by the running API process, so restarting that process invalidates existing sessions and requires users to log in again.

### Local verification

Start MySQL, then run the backend from `complaint` with `.\mvnw.cmd spring-boot:run`. In another terminal, run the frontend from `frontend` with `npm run dev`. Log in, navigate to My Complaints or My Profile, refresh the page, and verify that the route and account are restored. Close and reopen the browser within seven days to verify cookie persistence; sign out to confirm the cookie session is invalidated.
