# Password recovery email setup

Password recovery sends a single-use reset link to the account's registered email. Links expire after 30 minutes by default. Configure SMTP before using the **Forgot password?** link:

| Environment variable | Purpose |
| --- | --- |
| `MAIL_HOST` | SMTP server hostname |
| `MAIL_PORT` | SMTP port (default `587`) |
| `MAIL_USERNAME` | SMTP username, if required |
| `MAIL_PASSWORD` | SMTP password, if required |
| `MAIL_FROM` | Sender address; defaults to `MAIL_USERNAME` |
| `FRONTEND_URL` | Public frontend origin allowed by API CORS and used in reset links (default `http://localhost:5173`) |
| `PASSWORD_RESET_EXPIRATION_MINUTES` | Reset-link lifetime in minutes (default `30`) |

SMTP authentication and STARTTLS are enabled by default. Set `MAIL_SMTP_AUTH` or `MAIL_SMTP_STARTTLS_ENABLE` to `false` if your provider requires different settings. Keep SMTP credentials in environment variables; do not commit them to source control.

## Deployment

The Render service hosts the API, not the React page. Its `/` endpoint reports API health. Set `FRONTEND_URL` on Render to the public Vercel production origin (for example, `https://your-project.vercel.app`) so browsers can call the API. The frontend's `../frontend/.env.production` points its production build to this Render service.
