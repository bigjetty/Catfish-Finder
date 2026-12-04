# Project Overview
This is a full-stack web application with Stripe and PayPal integrations.

## Recent Changes (2026-01-16)
- Verified environment variable setup for Stripe and PayPal.
- Documented secret management process.

## User Preferences
- Clean, modern UI using Tailwind CSS and shadcn/ui.
- Secure handling of API keys using Replit Secrets.

## Project Architecture
- **Frontend**: React with Vite, Tailwind CSS, shadcn/ui.
- **Backend**: Express.js server.
- **Database**: PostgreSQL with Drizzle ORM.
- **Integrations**: Stripe, PayPal.

## Secret Management
All sensitive keys (API keys, client secrets, etc.) must be managed through the **Secrets** tab in the Replit sidebar. 
DO NOT hardcode keys in the source code.

Required Secrets:
- `STRIPE_PUBLISHABLE_KEY`: Your Stripe publishable key.
- `STRIPE_SECRET_KEY`: Your Stripe secret key.
- `PAYPAL_CLIENT_ID`: Your PayPal client ID.
- `PAYPAL_CLIENT_SECRET`: Your PayPal client secret.
- `DATABASE_URL`: PostgreSQL connection string.
- `SESSION_SECRET`: Secret for express-session.
