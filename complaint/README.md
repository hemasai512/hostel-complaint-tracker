## Deployment

The Render service hosts the API, not the React page. Its `/` endpoint reports API health. Set `FRONTEND_URL` on Render to the public Vercel production origin (for example, `https://your-project.vercel.app`) so browsers can call the API. The frontend's `../frontend/.env.production` points its production build to this Render service.
