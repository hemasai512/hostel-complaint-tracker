## Deployment

The Render service hosts the API, not the React page. Its `/` endpoint reports API health. Set `FRONTEND_URL` on Render to the public Vercel production origin (for example, `https://your-project.vercel.app`) so browsers can call the API. The frontend's `../frontend/.env.production` points its production build to this Render service.

Set `VITE_API_URL` in Vercel to the Render API origin (without a trailing `/api`); the checked-in `../frontend/.env.production` already specifies the current Render host.

Only the account with email `admin@hostel.com` and database role `ADMIN` can access admin features. Other accounts remain students even if their database role is set to `ADMIN`.
