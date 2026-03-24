# Waste Disposal System Website

Professional multi-role web application scaffold implementing the workflow:

1. User registration/login
2. Waste pickup request creation
3. Admin assignment to collector
4. Collector task execution and status updates
5. Real-time style notification updates
6. User feedback and complaint submission
7. Admin reporting and analytics

## Pages

- `index.html` - Home page and workflow overview
- `about.html` - System architecture and module explanation
- `services.html` - Core and advanced feature catalog
- `contact.html` - Contact form and operations details
- `auth.html` - Login/Register page
- `user-dashboard.html` - User module
- `collector-dashboard.html` - Collector module
- `admin-dashboard.html` - Admin module

## Tech Stack

- HTML5 + CSS3 + Vanilla JavaScript (ES modules)
- Browser localStorage used as the data layer mock for entities:
  - Users
  - Collectors
  - Admins
  - Pickup Requests
  - Waste Categories
  - Feedback
  - Complaints
  - Notifications

## Security Implemented (Client-side demo level)

- Password hashing using SHA-256 via Web Crypto API
- Role-based route guarding for dashboards
- Input validation in forms

## Demo Credentials

- Admin: `admin@wds.local` / `Admin@123`
- Collector: `collector@wds.local` / `Collector@123`
- User: `user@wds.local` / `User@123`

## Run

Open `index.html` in a browser.

For best module compatibility, run with a local server (for example using VS Code Live Server extension).
