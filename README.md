# Serial Owner Records

The React app and Express API are kept in separate folders.

## Folder structure

- `frontend/src/pages/` contains the main account page.
- `frontend/src/components/` contains the record form, serial lookup, and batch generator.
- `frontend/src/services/` contains API requests.
- `backend/models/` contains the MongoDB account model.
- `backend/controllers/` validates and handles account requests.
- `backend/routes/` maps API endpoints to controllers.
- `backend/middleware/adminAuth.js` protects admin serial generation and management.

## Run locally

1. Start your local MongoDB service.
2. In a terminal, start the API:

   ```powershell
   Set-Location backend
   npm install
   npm run dev
   ```

   Copy `backend/.env.example` to `backend/.env` and set `ADMIN_USERNAME` and
   `ADMIN_PASSWORD`. Adjust `MONGODB_URI` and `PORT` if needed. The example
   points to the local `connect_test` database; the API defaults to
   `serial_accounts` and port 3000 when those variables are unset.
3. In a second terminal, start the website:

   ```powershell
   Set-Location frontend
   npm install
   npm run dev
   ```

The public page supports serial-number lookup and activation. Admin tools are
available separately at `/admin` and require the backend admin username and
password.
After signing in, the admin dashboard lists all serials and provides batch
generation plus edit and delete actions for active accounts. The left sidebar
switches between serial numbers and batch history. Each batch records its
creation date, serial count, required reason, and serial list. Admins can
generate 1–100 sequential serials per batch; generated serials start inactive.
Each batch continues after the highest numeric serial already stored.
Listing, generating, editing, and deleting records all require the admin
session. Serial numbers cannot be changed after creation. Dashboard statistics
show total serials, serials created today, yesterday, and this week, plus
all-time activation counts for each category. Date periods are calculated in
UTC, with the week starting Monday.
The admin session is held in memory for up to eight hours and ends when the
backend restarts. Use HTTPS in production; the session cookie is marked Secure
when `NODE_ENV=production`.

Admins can view and print each generated serial's QR sticker. Users enter or
scan the serial on the public page, then provide their email, owner name,
contact number, and asset details to activate it. Car/Bike records need a
vehicle registration number; House/Shop records need a property number and
address. Each serial can be activated only once. A lookup changes the website
URL to `/<serial-number>` (for example, `/12345`), which can be opened or
refreshed directly. Active records display the public owner details and QR code;
email addresses are only shown in the authenticated admin dashboard.

Serial lookup remains public and returns the saved owner contact and address
details for active records. Do not expose real personal information online
unless public lookup is intended and appropriate access controls are in place.

Use Node.js 20.19 or newer.
