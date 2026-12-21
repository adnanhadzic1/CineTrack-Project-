
# CineTrack

CineTrack is a personal movie and TV-series tracker: search for titles, keep a watchlist (planned / watching / completed), and rate and review what you have seen.

University project for **IT 2001 Web Programming**. Current state: **Milestone 4 – JWT authentication, role-based authorization, middleware (request logging, error handling) and a frontend connected to the REST API** (on top of the Milestone 3 services, REST API and TMDB integration, the Milestone 2 database and DAO layer, and the Milestone 1 frontend design).

| | |
|---|---|
| Repository | https://github.com/adnanhadzic1/CineTrack-Project-.git |
| Deployed app | Not deployed (planned for Milestone 5) |
| Swagger / API docs | Local only: <http://localhost:8001/docs/> while the backend runs (the specification is `backend/openapi.yaml`) |
| Test accounts (local sample data only) | `demo.user@example.com` (user), `alex.admin@example.com` (admin), `sara.n@example.com` (deactivated, to test the 403 at login). All use the local demo password from the header of `database/cinetrack.sql`. Never reuse it anywhere else. |

## Current milestone: M4 (authentication, authorization, middleware, connected frontend)

### What M4 adds

- **Registration and login** (`POST /auth/register`, `POST /auth/login`). Passwords are hashed with `password_hash()` (bcrypt) and checked with `password_verify()`. A new account always gets the role `user`.
- **JWT**: after login the backend issues a signed token (HS256, valid for `jwt.ttl_seconds`, default 1 hour). The frontend sends it with every API request as `Authorization: Bearer <token>`.
- **Authentication middleware** (`backend/middleware/AuthMiddleware.php`) checks the token on every protected route. A missing, broken, changed or expired token gives **401**. It also loads the user from the database, so a deleted or deactivated account stops working at once.
- **Role middleware** (`backend/middleware/RoleMiddleware.php`), reusable, for example `new RoleMiddleware('admin')`. The wrong role gives **403**.
- **Ownership rules**: a normal user only reads and changes their own watchlist and reviews (another user's data gives 403). Admins have CRUD for all entities.
- **Request logging** (`backend/middleware/RequestLogger.php`) writes one line per request into `backend/logs/info.log`. The **error handler** (`backend/middleware/ErrorHandler.php`) turns every error into JSON and writes problems into `backend/logs/error.log` (see "Middleware and logs").
- **Connected frontend**: every screen loads and saves its data through the REST API (AJAX with `fetch`). The mock data file was removed. A 401 sends the user to the login page; a 403 shows a permission message. The Admin link and page are shown only to admins. The dashboard is personal, and the admin panel works on real data.
- **External API in the UI**: Discover can search TMDB, and **Add to watchlist** on a TMDB result copies the title into CineTrack (`POST /external/titles/import`). The details window loads the description, rating and length live from TMDB.

### Who may do what

| | Guest (no token) | User | Admin |
|---|---|---|---|
| Register, log in | yes | – | – |
| Read titles, genres, title-genre links | yes | yes | yes |
| Own account (`GET/PUT /auth/me`) | 401 | yes | yes |
| Own watchlist and own reviews (create, read, update, delete) | 401 | yes | yes |
| Other users' watchlists | 401 | 403 | yes |
| Read other users' reviews | 401 | yes (view only) | yes |
| Change or delete other users' reviews | 401 | 403 | yes (moderation) |
| TMDB search, details, import | 401 | yes | yes |
| Create, change, delete titles, genres, title-genre links | 401 | 403 | yes |
| `/users` (all user accounts) | 401 | 403 | yes |
| Delete themselves, remove their own admin role, deactivate themselves | – | – | 409 (so the app cannot lose its admin by accident) |

The backend enforces every rule. Hiding buttons in the frontend is only for convenience.

### Known limitations (honest list)

- **The TMDB integration has still not been tested against the real TMDB.** No real access token was available. All TMDB tests (automatic and in the browser) use the local FAKE TMDB server `backend/tests/fake_tmdb.php`. Test it yourself with your own token (see "External API (TMDB)").
- **The token is kept in `localStorage`**, so a page refresh keeps the login. Any script running on the page could read it. The app escapes all user text before putting it into the page (`esc()` in `frontend/js/utils/dom.js`) to prevent that, but an HttpOnly cookie would be safer. This trade-off was chosen because it is simple and works with a frontend on a different origin.
- **Logging out does not cancel the token on the server.** A JWT cannot be "deleted"; it stays valid until it expires (1 hour by default). The frontend forgets it. A deactivated or deleted account is refused at once, because the middleware reads the user from the database on every request.
- **No rate limiting** of login attempts. Failed logins are logged in `error.log`, but not slowed down.
- **The JWT code is a small hand-written HS256 class** (`backend/services/Jwt.php`) instead of the `firebase/php-jwt` package, because Packagist could not be reached where M4 was developed and the course asks for few libraries. It is tested (signature, changed payload, other secret, expiry, missing expiry), but a well-known library is the usual choice in real projects.
- **Browser tests were run with an automated Chrome script (Playwright) that is not part of this repository**, like in M1. Firefox, Safari and real phones were not tested. The PHP tests in `backend/tests/` are in the repository and can be re-run.
- **Database tests were run on MariaDB 10.11, not on MySQL 8.**
- Not deployed yet (M5).

### Frontend (design from M1, connected in M4)

- Single-page app with hash routing (`#/dashboard`, `#/discover`, …). Moving between pages does not reload the browser.
- Screens: Login, Register, Dashboard, Discover, Watchlist, Reviews, Profile, Admin panel. The M1 design is unchanged.
- Every page except Login and Register needs a login; without a token the app opens `#/login`.
- Dashboard: personal numbers, "Continue watching", recent changes and new releases that are not on your watchlist yet.
- Discover: search, movie/TV filter, genre filter, sort, details modal, add to watchlist, and the TMDB search with "Add to watchlist".
- Watchlist: filter by status and type, change status, write a review, remove (with confirmation).
- Reviews: create, edit and delete with validation (one review per title).
- Profile: change name and e-mail, change password (needs the current password).
- Admin panel (admins only): users, titles (with genres), genres, all watchlist entries and all reviews, each with create, edit and delete.
- Loading, success and error states for requests; responsive layout, keyboard-accessible, visible focus.

## Technology stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, CSS3, vanilla JavaScript (ES modules), Fetch API (AJAX, M4) |
| Backend | PHP 8.1+ with PDO (DAO layer), FlightPHP 3 REST routes and middleware, service classes, cURL for TMDB |
| Database | MySQL (schema and sample data in `database/cinetrack.sql`, M2) |
| Authentication | JWT (HS256, small helper `backend/services/Jwt.php`), bcrypt password hashes, roles `admin` and `user` (M4) |
| External API | The Movie Database (TMDB), called only from the backend (M3) |
| Docs | OpenAPI 3 (`backend/openapi.yaml`) + Swagger UI |

No frontend framework, bundler or Bootstrap is used. The only Composer package is FlightPHP.

## Project structure

```
CineTrack/
├── frontend/
│   ├── index.html            single HTML page (the SPA shell)
│   ├── css/                  styles.css (theme, components), responsive.css (breakpoints)
│   ├── views/                HTML templates (login.html, dashboard.html, …) and one <screen>-view.js per screen
│   ├── assets/               images/ and icons/ (placeholders)
│   └── js/
│       ├── app.js            entry point: login check, picks a view for the current route
│       ├── router.js         tiny hash router
│       ├── state.js          the logged-in user's data, loaded from and saved through the API (M4)
│       ├── services/         api-service.js (every backend call, the JWT, 401 handling), template-service.js
│       ├── components/       navigation, cards, modals, toasts, review form, …
│       └── utils/            small helpers (escaping, form validation)
├── backend/                  see backend/README.md
│   ├── config/               config.example.php (template), Config.php, Database.php; config.php is git-ignored
│   ├── dao/                  BaseDao + 6 DAO classes (M2)
│   ├── services/             one service per entity, TmdbService (M3), AuthService, Jwt, Logger (M4)
│   ├── routes/               FlightPHP routes, one file per entity, external.php, auth.php (M4), helpers.php
│   ├── middleware/           AuthMiddleware, RoleMiddleware, RequestLogger, ErrorHandler (M4)
│   ├── logs/                 info.log and error.log are written here (git-ignored)
│   ├── public/               index.php (entry point) and docs/ (Swagger UI)
│   └── tests/                dao_test.php (M2), api_test.php (M3), auth_test.php (M4), helpers.php, fake_tmdb.php
├── database/
│   ├── cinetrack.sql         schema + fictional sample data (M2)
│   └── erd/erd.md            ERD (Mermaid)
├── docs/                     PLAN.md, AI_LOG.md
├── AGENTS.md                 rules for AI assistants
└── README.md
```

The course document lists "views (HTML templates)" as a frontend folder. `frontend/views/` contains real HTML template files: `login.html`, `register.html`, `dashboard.html`, `discover.html`, `watchlist.html`, `reviews.html`, `profile.html`, `admin.html` and `admin-forbidden.html` (the 403 page shown instead of the admin panel for a normal user). At start-up `js/services/template-service.js` loads them once with `fetch` (static frontend files, not backend calls). Each `<screen>-view.js` draws its template and then fills in the data and attaches event listeners, so navigation never reloads the page. Because templates are fetched, the app must be served over HTTP. `frontend/assets/` (`images/`, `icons/`) holds only `.gitkeep` placeholder files, because the app uses inline SVG icons, generated poster panels and TMDB poster images.

## Database and DAO layer (M2)

**Tables** (InnoDB, utf8mb4): `users`, `titles`, `genres`, `title_genres` (junction table), `watchlist_items`, `reviews`. The diagram, constraints and delete rules are in [`database/erd/erd.md`](database/erd/erd.md); the SQL is in [`database/cinetrack.sql`](database/cinetrack.sql). M4 needed no database change: the `users` table already had `password_hash`, `role` and `is_active`.

- A user has many watchlist items and many reviews; a title can be on many watchlists and have many reviews; titles and genres are many-to-many through `title_genres`.
- One watchlist entry and one review per user and title (unique keys); the same genre cannot be added twice to a title; `titles.tmdb_id` may be empty (`NULL`) and is unique together with `media_type`.
- Deleting a user, title or genre deletes the rows that depend on it (`ON DELETE CASCADE`); ratings must be 1 to 5 and progress 0 to 100 (CHECK).
- Passwords are stored only as bcrypt hashes. The sample data is fictional. The sample users share one **local demo** password written in the header of the SQL file; since M4 they can log in with it (see "Test accounts").

**DAO classes** (`backend/dao/`): `BaseDao` (shared PDO code and generic `findAll`, `findById`, `create`, `update`, `delete`) and `UserDao`, `TitleDao`, `GenreDao`, `TitleGenreDao`, `WatchlistItemDao`, `ReviewDao`. All queries use prepared statements. More detail in [`backend/README.md`](backend/README.md).

### Set up and test the database (you need MySQL 8.0.16+ (or MariaDB 10.11, which is what was tested), and PHP 8.1+ with `pdo_mysql`)

```bash
mysql -u root -p < database/cinetrack.sql                         # 1. create database `cinetrack` with sample data
cp backend/config/config.example.php backend/config/config.php   # 2. your own settings (git-ignored, never commit it)
#    edit backend/config/config.php and fill in your MySQL user and password
php backend/tests/dao_test.php                                    # 3. run the DAO check; the last line must say "0 failed"
```

The import can be repeated: it drops and recreates the tables.

## Backend: services, REST API, OpenAPI and TMDB (M3, protected in M4)

Request flow (since M4 with middleware in front of the route code):

```
Frontend (fetch + JWT) -> RequestLogger -> FlightPHP route -> AuthMiddleware -> RoleMiddleware -> route -> Service -> DAO -> MySQL -> JSON
                                           any error anywhere -> ErrorHandler -> JSON error (+ a line in logs/error.log)
```

- **Routes** (`backend/routes/`, one file per entity) read the request, call a service and send JSON. No SQL. Since M4 they also say which middleware protects them and check ownership.
- **Services** (`backend/services/`) hold the rules and are the only code that calls DAOs. `UserService` never returns password hashes and stores passwords with `password_hash()`. Helpers: `Validator`, `Format`, `ApiException`, and in M4 `Jwt` and `Logger`.
- **DAOs** (M2) run the prepared statements.
- Answers always look like `{"success":true,"data":...,"message":"..."}` or `{"success":false,"message":"...","errors":{"field":"problem"}}`. Unexpected errors give a generic 500 and are logged in `backend/logs/error.log` only (no SQL, paths or stack traces in responses).

### Install, configure and start

```bash
cd backend && composer install && cd ..                          # 1. installs FlightPHP into backend/vendor
mysql -u root -p < database/cinetrack.sql                         # 2. database with sample data
cp backend/config/config.example.php backend/config/config.php   # 3. your settings (git-ignored): MySQL user/password, JWT secret, TMDB token
php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"                 #    prints a random JWT secret: paste it as jwt.secret
php -S localhost:8001 -t backend/public                           # 4. start the API
```

Then open <http://localhost:8001/> (health message) and <http://localhost:8001/docs/> (Swagger UI). Swagger UI loads its JavaScript from a CDN (`cdn.jsdelivr.net`), so the documentation page needs an internet connection. The specification itself is `backend/openapi.yaml`, also served at <http://localhost:8001/openapi>.

### Endpoints (all JSON; full details, schemas and examples in Swagger)

| Entity | Endpoints |
|--------|-----------|
| Auth (M4) | `POST /auth/register`, `POST /auth/login`, `GET/PUT /auth/me` |
| Users (admin only) | `GET/POST /users`, `GET/PUT/DELETE /users/{id}` |
| Titles | `GET/POST /titles` (filters `search`, `type`, `genreId`), `GET/PUT/DELETE /titles/{id}` |
| Genres | `GET/POST /genres`, `GET/PUT/DELETE /genres/{id}` |
| Title genres (composite key) | `GET /title-genres?titleId=&genreId=`, `POST /title-genres`, `DELETE /title-genres/{titleId}/{genreId}`, `PUT /titles/{titleId}/genres` (replace all) |
| Watchlist items | `GET/POST /watchlist-items` (filters `userId` (admins), `status`), `GET/PUT/DELETE /watchlist-items/{id}` |
| Reviews | `GET/POST /reviews` (filters `userId`, `titleId`), `GET/PUT/DELETE /reviews/{id}` |
| TMDB (login needed) | `GET /external/titles/search?query=&type=&page=`, `GET /external/titles/{movie\|tv}/{tmdbId}`, `POST /external/titles/import` (M4) |

Status codes used: 200, 201, 400 (invalid input), 401 (missing, invalid or expired token; wrong login), 403 (wrong role, another user's data, deactivated account at login), 404, 405 (wrong method), 409 (duplicate), 500, and for TMDB problems 502, 503, 504. Which routes need a token or the admin role is in "Who may do what" above and in Swagger (lock icon).

### External API (TMDB)

1. Create a free account at <https://www.themoviedb.org/>, open Settings, API, and copy your **API Read Access Token**.
2. Paste it into `backend/config/config.php` as `tmdb.api_read_token`. The file is git-ignored. Never put the token in the frontend, in `config.example.php` or in a commit.
3. Restart the backend and test it in the app: log in, open Discover, type a title, click "Search TMDB for the text above", then "Add to watchlist" on a result. (Since M4 the endpoints need a token, so a plain `curl` without `Authorization: Bearer ...` gets 401.)

Without a token the endpoints answer `503` ("not configured") and the Discover panel shows an error state, never invented results. TMDB timeouts give 504, a refused connection or rate limit 503, and a bad or failed TMDB answer 502. The TMDB attribution text is shown under the panel and in the footer; check TMDB's current attribution rules yourself before the final submission.

**Honest status:** the TMDB code was tested only against a local FAKE TMDB server (`backend/tests/fake_tmdb.php`), in M3 and again in M4. It has **not** been run against the real TMDB, because no token was available. Step 3 above is the test you must do yourself.

### Automatic tests

```bash
php backend/tests/dao_test.php     # M2: 87 checks on the DAO layer
php backend/tests/api_test.php     # M3 (+ M4 login): 135 checks on the REST API, services and TmdbService, sent as the admin
php backend/tests/auth_test.php    # M4: 80 checks on registration, login, JWT, 401/403, ownership, error handling and the logs
```

All need the database (freshly imported) and `backend/config/config.php`. The API tests start their own temporary servers (ports 18001, 18002, 18099), use only the fake TMDB server and remove the rows they create. Each must end with "0 failed".

## Authentication and JWT (M4)

1. **Register** `POST /auth/register` `{"name","email","password"}` or **log in** `POST /auth/login` `{"email","password"}`.
2. The backend checks the password with `password_verify()` against the bcrypt hash in `users.password_hash`, and answers `{"token": "...", "expiresIn": 3600, "user": {...}}`. A wrong e-mail and a wrong password get the same 401 message, so nobody can find out which e-mails are registered. A deactivated account gets 403.
3. The token is a JWT, `header.payload.signature`. The payload holds `sub` (user id), `role`, `iat` (issued at) and `exp` (expires at), never a password. The signature is HMAC-SHA256 with `jwt.secret` from `config.php`, so a changed token (for example `"role": "admin"`) is refused.
4. The frontend stores the token (`localStorage`) and `api-service.js` adds `Authorization: Bearer <token>` to every request.
5. On a protected route `AuthMiddleware` verifies the token and loads the user, `RoleMiddleware` checks the role, and the route checks ownership (`ownerIdFor()`, `requireOwnerOrAdmin()` in `routes/helpers.php`).
6. Log out: the frontend forgets the token. When the token expires, the next request gets 401 and the frontend opens the login page with a message.

**Configuration** (in `backend/config/config.php`, git-ignored; the template is `config.example.php`):

| Setting | Meaning |
|---|---|
| `jwt.secret` | At least 32 random characters. Without it every protected route answers a generic 500 and `error.log` says why. Create one with `php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"`. |
| `jwt.ttl_seconds` | How long a token is valid (default 3600 = 1 hour). |
| `app.timezone` | Time zone of the times in the log files (default `Europe/Sarajevo`). |
| `db.*`, `app.allowed_origin`, `tmdb.*` | As in M2/M3. |

No environment variables are needed. (Only the automatic tests use `CINETRACK_CONFIG_FILE` to point the API to a temporary test configuration.)

**Note for M5 (Apache):** PHP's built-in server passes the `Authorization` header to PHP. Some Apache setups drop it; then add `SetEnvIf Authorization "(.*)" HTTP_AUTHORIZATION=$1` to the `.htaccess`.

## Middleware and logs (M4)

| Middleware | File | What it does |
|---|---|---|
| Request logging | `middleware/RequestLogger.php` | One line per request in `logs/info.log`: time, method, route, status, user, role, duration. Registered with `register_shutdown_function()`, so 401/403/404/500 answers (which end the script early) are logged too. |
| Error handling | `middleware/ErrorHandler.php` | Every error becomes JSON. 401 and 403 are written to `error.log` as "Rejected request"; database errors and unhandled exceptions are written with their real message, but the client only gets "Something went wrong on the server." (no stack trace, SQL or file path). |
| Authentication | `middleware/AuthMiddleware.php` | Verifies the JWT, loads the user, `Flight::set('user', ...)`; otherwise 401. |
| Authorization | `middleware/RoleMiddleware.php` | Reusable role check, e.g. `new RoleMiddleware('admin')`; otherwise 403. |

The route files attach the middleware with `->addMiddleware($requireLogin)` or `->addMiddleware($requireAdmin)`; both lists are defined in `backend/public/index.php`.

**What is logged** (`backend/services/Logger.php`, one line per event, never passwords or tokens):

| `backend/logs/info.log` | `backend/logs/error.log` |
|---|---|
| every request (time, method, route, status, user, role) | unhandled exceptions |
| successful logins and registrations | database errors |
| every TMDB call (`External API call: TMDB GET /search/multi -> HTTP 200`) | failed logins (wrong password, unknown e-mail, deactivated account) |
| | rejected requests (401 and 403) |
| | TMDB failures (timeout, no connection, bad answer, rate limit, token refused, not configured) |

Example lines:

```
[2026-12-20 20:41:03 +01:00] GET /watchlist-items 200 user=#1 demo.user@example.com role=user 4ms
[2026-12-20 20:41:09 +01:00] Rejected request (403): POST /genres - Only admin accounts may do this - user=#1 role=user
```

The log files are git-ignored (`backend/logs/*`; only `.gitkeep` is committed).

**Showing the logs at the defense:**

```bash
tail -f backend/logs/info.log backend/logs/error.log      # leave this running in a second terminal
```

Then in the app: log in with a wrong password (error.log: "Failed login"), log in correctly (info.log: "Login successful"), open `#/admin` as a normal user, or run `curl -X POST http://localhost:8001/genres` without a token (error.log: "Rejected request (401)"), and search TMDB (info.log: "External API call"; without a TMDB token, error.log: "External API failure").

## Testing login and registration by hand

1. Import the database, create `config.php` with a JWT secret, start the API and the frontend (see "Running the whole app locally"), open <http://localhost:8000/>.
2. You land on the login page. Log in as `demo.user@example.com` with the demo password: the dashboard shows "Welcome back, Demo" and the numbers of that user's watchlist. There is no Admin link.
3. Type `#/admin` in the address bar: a 403 page.
4. Log out, log in as `alex.admin@example.com`: the Admin link appears, and the admin panel lists the real users.
5. Log in as `sara.n@example.com`: "This account has been deactivated" (403).
6. Register a new account: you are logged in at once, with an empty dashboard.
7. Swagger: <http://localhost:8001/docs/>, run `POST /auth/login`, copy the token, click **Authorize**, paste it, try `GET /auth/me`, then `GET /users` (403 as a user, 200 as the admin).

## Roles

`user` (manages their own watchlist, reviews and profile, reads the catalogue and all reviews) and `admin` (CRUD for all entities: users, titles, genres, title-genre links, every user's watchlist items and reviews). See "Who may do what" above.

Change from the M1 plan: M1 planned that admins would *not* manage other users' private watchlists. The official M4 requirement says admins must be able to perform CRUD on all entities, so admins can now manage watchlist entries too.

## Running the whole app locally

Two terminals, from the repository root (after the database and `config.php` are set up, see above):

```bash
php -S localhost:8001 -t backend/public      # terminal 1: the API
cd frontend && python3 -m http.server 8000   # terminal 2: the frontend (or: php -S localhost:8000 -t frontend)
```

Then open <http://localhost:8000/>, with `localhost` and not `127.0.0.1`, because CORS allows exactly `app.allowed_origin`. ES modules do not work from `file://`. No build step and no `npm install` are needed. The API address used by the frontend is `API_CONFIG.baseUrl` in `frontend/js/services/api-service.js`.

## Next steps

M2 database + DAOs (done) → M3 services, routes, OpenAPI, TMDB endpoint (done) → M4 authentication, middleware, logging, connected frontend (done, see the limits above) → M5 MVC, validation, deployment. Details and deadlines: [`docs/PLAN.md`](docs/PLAN.md).

## Checking the project yourself

Syntax check of every JavaScript and PHP file, run from the project root:

```bash
find frontend/js frontend/views -name '*.js' -exec node --check {} \;
find backend -path backend/vendor -prune -o -name '*.php' -exec php -l {} \; | grep -v "^No syntax errors"
```

No output means no syntax errors. Then run the three PHP test scripts (above), start the whole app and check by hand:

- Every sidebar screen opens without a page reload and the browser console stays free of errors.
- Watchlist: change a status (completed to watching must not keep 100%), remove a title, write a review; refresh the page: the changes are still there (they are in the database).
- The steps in "Testing login and registration by hand".
- Resize the window to tablet and phone width: no horizontal scrolling, the menu button opens the drawer.

## AI assistance

This project was built with AI assistance (Claude). What was generated, the prompts, the mistakes found and the checks performed are recorded in [`docs/AI_LOG.md`](docs/AI_LOG.md). Project rules for AI assistants are in [`AGENTS.md`](AGENTS.md).

## Reflections (Milestone 1)

- **What worked:** a hash router, one in-memory state module and one file per screen kept the SPA small and easy to follow. Keeping all mock data in a single file made it clear what had to be replaced by the API in M4.
- **What was weak:** nothing was saved, there was no real authentication or authorization, and the admin screen was only hidden by a visual role switch (all fixed in M4).
- **Trade-offs:** titles can have no TMDB id in the ERD so that admin-added titles are possible.

## Reflections (Milestone 2)

- **What worked:** copying the ERD into SQL one-to-one, and letting the database enforce the rules (foreign keys, unique keys, CHECK) instead of only checking in PHP. A small `BaseDao` removes repeated code, and each DAO stays short.
- **Limits:** the DAOs trust their caller; who may read which watchlist is decided above them (services in M3, middleware and routes in M4). The junction-table DAO does not fit the single-`id` base class cleanly, so it replaces three inherited methods.
- **Testing:** the test script runs against a real database, but only MariaDB 10.11 was available; run it once on your own MySQL.

## Reflections (Milestone 3)

- **What worked:** one service per entity with a shared `Validator` kept the rules in one place and the routes tiny. Tests that send real HTTP requests found problems that reading the code did not (see [`docs/AI_LOG.md`](docs/AI_LOG.md)).
- **Limits (at the time):** the API had no authentication (fixed in M4); the TMDB integration is untested against the real TMDB; Swagger UI needs a CDN; FlightPHP was installed in the development sandbox from GitHub because Packagist was unreachable there, so run `composer install` on your machine.

## Reflections (Milestone 4)

- **What worked:** putting every backend call behind one `apiRequest()` function made the JWT header and the 401 handling one small piece of code. Keeping `state.js` as a local copy that is only updated after the backend answers "success" let most views stay almost unchanged. Running the tests with a deliberately broken role check (they then failed) showed that they really test the rules.
- **Limits:** token in `localStorage`, no server-side logout, no login rate limiting, a hand-written JWT class, TMDB still untested against the real service (see "Known limitations").
- **For M5:** deployment (HTTPS, the `Authorization` header on Apache, a real JWT secret on the server), the MVC structure, and testing in more browsers.
