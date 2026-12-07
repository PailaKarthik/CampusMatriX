# Campus Matrix local setup

Campus Matrix uses a React client, an Express API, and Neon PostgreSQL. For local development, the Vite server forwards `/api` to port 5000.

1. Open **Connect** in the Neon Console. Select the branch, database, and role for Campus Matrix and copy the pooled connection string. [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)
2. Use `Server/.env.example` as a template for `Server/.env`. Set `DATABASE_URL` to the pooled URL and set a random JWT secret. To initialize the schema with a direct connection, set `DATABASE_URL_DIRECT` to the direct URL for the same branch and database. The init command uses `DATABASE_URL` when the direct URL is omitted. The role used for initialization must be able to create tables in the target database.
3. Run these commands from the repository root with Node.js 20.19+ on the 20.x release line or Node.js 22.12+.

   **Install and initialize the API**

   ```powershell
   cd Server
   npm install
   npm run db:init
   ```

   **Start the client and API together**

   ```powershell
   cd Client
   npm ci
   npm run dev
   ```

   The client command starts the API if needed and prints its PostgreSQL connection status. To run them in separate terminals, use `npm run dev` in `Server` and `npm run dev:client` in `Client`.

4. Open the local URL printed by Vite, usually `http://localhost:5173/`. Visitors can browse the campus directory without an account.
5. Create the first administrator from the server terminal, then sign in at `/login` and open **Creator requests** in the admin console.

   ```powershell
   npm run admin:bootstrap -- admin@example.com "Campus Administrator"
   ```

   The command prompts for a password without displaying it. Use at least 15 characters and at most 72 UTF-8 bytes. For an account that already exists and whose ownership you have verified, an operator can run `npm run admin:grant -- admin@example.com` from `Server`. Promotion sets a new password and revokes the account’s existing sessions. The account owner then signs in again.
6. Sign in as an approved creator on a laptop or desktop. Create a campus with a university name and the northwest and southeast GPS coordinates. Add places, open a building’s floor editor, and save its rooms and timetables. Publish and open the generated viewer link.

Canvas dimensions and place sizes are in map pixels. The campus bounds calibrate the map to GPS coordinates. The editor records measured room coordinates when supplied. The viewer reports the device’s estimated GPS accuracy and shows an approximate campus-level position.

Visitors can use **Use my location** to sort universities by the closest published campus. Distances are straight-line estimates based on each campus’s GPS center. Browsers offer location on secure connections such as HTTPS and localhost. [W3C Geolocation](https://www.w3.org/TR/geolocation/)

Published edits appear after a viewer reload. The public viewer searches saved map data directly. The optional ML service is separate from the viewer workflow.

## Roles and database upgrades

- **Viewer** is public access. Visitors can open published maps and timetables without an account.
- **Creator** is the account role assigned at registration. The creator workspace opens at `/creator/projects`. Only approved creators can write campus data, and each creator can edit their own projects.
- **Admin** opens at `/admin/analytics`. The admin console has a read-only project inventory, campus reports, and creator reviews. Undoing a decline returns the request to Pending and records the action in its review history.

Run `npm run db:init` from `Server` before starting the upgraded API. It records each migration and applies pending changes in a transaction. Existing approved creators and admins keep their access. Legacy student accounts become unrequested creators and can request access. Account IDs, campus data, and existing public links are preserved. Existing sessions need a fresh sign-in when upgrading to stored sessions.

The viewer analytics migration starts collecting activity once the updated public viewer is running. **Analytics** shows overall traffic and a breakdown by published campus. Open a campus to inspect its site and floor plans, room count, and most visited rooms. Unique viewers are estimated through a random browser identifier. Refreshing a map increments total views, while repeat opens from the same browser count once toward unique viewers for the selected period. Reports and creator review dates use India Standard Time.

The audit table records creator requests, approval decisions, and admin provisioning. Map coordinates and timetable constraints apply to new writes. PostgreSQL keeps older rows available for review until each added constraint has been validated. [PostgreSQL ALTER TABLE](https://www.postgresql.org/docs/current/sql-altertable.html)

Existing MySQL data requires a separate import. Preserve primary IDs and share tokens during the import, then reset each table's identity sequence to follow the imported IDs.
