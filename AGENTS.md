# AGENTS.md – instructions for AI coding assistants

Read this file before changing anything. Update it whenever the architecture changes (it must be updated in every milestone).

## Project purpose

CineTrack is a movie and TV-series tracking single-page app, built individually for the university course **IT 2001 Web Programming**. The student must be able to explain every line during a defense **without AI tools**, so prefer simple, readable code over clever code.

Current milestone: **M4** (JWT authentication, role-based authorization, middleware for authentication, roles, request logging and error handling, and a frontend fully connected to the REST API). M1 delivered the frontend design, ERD and docs, M2 the schema and DAOs, M3 the services, REST API, OpenAPI and TMDB. M5 (MVC, validation, deployment) is planned in `docs/PLAN.md`. **Only implement the milestone you were asked to implement.**

## Mandatory technology stack (do not change silently)

- Frontend: HTML5, CSS3, vanilla JavaScript (ES modules). Bootstrap is allowed but unused so far. No React/Vue/Angular, no bundler.
- Backend: PHP with **FlightPHP** for all REST routes.
- Database: **MySQL**, accessed only through **PDO** with prepared statements.
- Auth: **JWT** (HS256, small helper `backend/services/Jwt.php`, no library), bcrypt via `password_hash()`/`password_verify()`, roles `admin` and `user`.
- External API: **TMDB**, called only from the backend.
- API docs: OpenAPI + Swagger UI.

Do not add dependencies unless they are needed. Explain any new dependency to the student first.

## Architecture boundaries

Final request flow:

```
view → frontend service → fetch → FlightPHP route → middleware → service → DAO → PDO/MySQL → JSON → UI update
```

- **Strict separation.** The frontend is HTML/CSS/JS only. The backend is PHP returning JSON only. Never put PHP in frontend files or generate HTML in PHP.
- **Routes** (`backend/routes/`): one file per entity (`users.php`, `titles.php`, `genres.php`, `title-genres.php`, `watchlist-items.php`, `reviews.php`) plus `external.php` (TMDB), `auth.php` (M4: register, login, `/auth/me`) and `helpers.php` (`respond`, `respondError`, `jsonBody`, `idQuery`, `textQuery`, and since M4 `currentUser`, `isAdmin`, `ownerIdFor`, `requireOwnerOrAdmin`). A route parses the request, calls a service and returns JSON with the right status code. No SQL, **never a DAO**. Every protected route ends with `->addMiddleware($requireLogin)` or `->addMiddleware($requireAdmin)`. `backend/public/index.php` is the entry point: registers `RequestLogger` and `ErrorHandler`, defines `$requireLogin` / `$requireAdmin`, CORS (allows the `Authorization` header), route includes, `Flight::start()`.
- **Middleware** (`backend/middleware/`, M4): `AuthMiddleware` (verifies `Authorization: Bearer <JWT>`, loads the user from the database, `Flight::set('user', …)`, otherwise 401), `RoleMiddleware` (reusable: `new RoleMiddleware('admin')`, otherwise 403; must come after `AuthMiddleware`), `RequestLogger` (one `info.log` line per request through `register_shutdown_function`, because error answers end with `exit`), `ErrorHandler` (maps Flight `error`/`notFound`/`methodNotFound` to JSON; logs 401/403, database errors and unhandled exceptions). Never copy their logic into routes.
- **Authorization rules (M4):** public = register, login, GET of titles/genres/title-genres. Logged in = `/auth/me`, own watchlist items and reviews (the user id comes from the token through `ownerIdFor()`; another user's id is 403), reading all reviews, TMDB endpoints. Admin = all of `/users`, writes on titles/genres/title-genres, and CRUD on every user's watchlist items and reviews (official M4 requirement: admins have CRUD for all entities). An admin cannot delete themselves, remove their own admin role or deactivate themselves (409). New accounts from `/auth/register` are always `user`.
- **Services** (`backend/services/`): `UserService`, `TitleService`, `GenreService`, `TitleGenreService`, `WatchlistItemService`, `ReviewService` hold business rules and validation and are the **only** layer that calls DAOs. Helpers: `Validator` (field checks), `Format` (snake_case to camelCase), `ApiException` (message + HTTP status + field errors; expected problems are thrown as this, everything else becomes a generic 500). `TmdbService` is the TMDB client (cURL, Bearer read token from config, timeouts, status mapping 404/503/502/504, cleaned camelCase output). Since M4: `AuthService` (register, login, own-account update, `jwtSettings()` which refuses a missing or short secret), `Jwt` (encode/decode HS256 with `hash_hmac` and `hash_equals`, checks `exp`), `Logger` (`Logger::info()` → `logs/info.log`, `Logger::error()` → `logs/error.log`, one line per event, never passwords or tokens). `TmdbService` logs every call (info) and every failure (error); `TitleService::importFromTmdb()` copies a TMDB title into `titles`. Plain classes only: no interfaces, factories or containers.
- **API conventions:** JSON bodies and responses use camelCase (the database uses snake_case). Success: `{"success":true,"data":...,"message":...}`; error: `{"success":false,"message":...,"errors":{}}`. PUT changes only the fields that are sent. Duplicates are 409, invalid input 400 (with per-field `errors`), missing rows 404. `title_genres` has no id: use `TitleGenreService` / `TitleGenreDao` methods (`add`, `remove`, `replaceForTitle`). Passwords are hashed in `UserService`; no response ever contains `password_hash`.
- **OpenAPI** (`backend/openapi.yaml`, served at `/openapi`) must list exactly the routes that exist; Swagger UI is `backend/public/docs/index.html` (CDN, pinned version). Change the spec in the same commit as any route change. The URL has no `.yaml` ending on purpose (PHP's built-in server answers such URLs with its own 404).
- **M5 boundary:** M4 does not restructure the code into MVC, add a deployment, or add new libraries. Do not start M5 work unless asked.
- **DAOs** (`backend/dao/`): database access only. `BaseDao` provides `run`, `fetchOne`, `fetchAll` and the generic `findAll`, `findById`, `create`, `update`, `delete`; each `<Entity>Dao` extends it, sets `$table` and the `$columns` it may write, and adds specific finders. All values go through `?` placeholders; column names come from `$columns`, never from the caller. `UserDao` never returns `password_hash` except `findByEmailWithPasswordHash()` (login only). A DAO method that changes several rows uses a transaction (`TitleGenreDao::replaceForTitle`). DAOs do not know about HTTP and are called only by services.
- **Database connection**: `backend/config/Database.php` builds one PDO connection from `backend/config/config.php` (git-ignored; copy `config.example.php`). PDO uses exception mode, real prepared statements and utf8mb4. A failed connection is written to `logs/error.log` ("Database error") and reported with a generic message.
- **Database file**: `database/cinetrack.sql` is the schema plus fictional sample data and must stay in sync with `database/erd/erd.md`. Table names are plural `snake_case`; foreign keys are `<singular>_id`; constraint names use the prefixes `uq_`, `idx_`, `fk_`, `chk_`.
- **Frontend services** (`frontend/js/services/`): the **only** frontend files that call `fetch`. `api-service.js`: `apiRequest(path, {method, body})` (adds `Authorization: Bearer <token>`, returns `data`, throws `ApiError` with `status` and `fieldErrors`; a 401 after a token was sent clears the token and calls the session-expired handler from `app.js`), `login`, `register`, `logout`, and the token functions (`localStorage` key `cinetrack.token`). `template-service.js` loads the static HTML templates from `frontend/views/`; it never talks to the backend. Views and components must not call `fetch`.
- **Frontend state** (`frontend/js/state.js`, M4): a local copy of the logged-in user's data (`user`, `genres`, `titles` with `genreIds`, own `watchlist`, own `reviews`) filled by `loadAppData()`. Every action (`addToWatchlist`, `setWatchStatus`, `saveReview`, `saveProfile`, `importTmdbTitle`, …) calls the API first and updates the copy only after success. The admin panel loads its own data (`/users`, all `/watchlist-items`, all `/reviews`) through `apiRequest`.
- **Frontend routing (M4):** `app.js` sends every app page to `#/login` without a token, loads the data before the first page, and draws the 403 page for `#/admin` when the user is not an admin. Errors are shown with `showError()` (403 → "Permission denied: …", 400 → the field errors) and successes with `successToast()` from `components/toast.js`.
- **Views**: `frontend/views/<screen>.html` holds the page layout (course requirement "views (HTML templates)"). `frontend/views/<screen>-view.js` draws the template, fills `data-bind` / `data-slot` spots (escape anything placed in a slot with `esc()`) and attaches listeners. Every template must be used by a view.
- For normal users, watchlist and review writes and watchlist reads always use the user id from the verified JWT (`ownerIdFor()`), never a client-supplied id. Only admins may pass another `userId`. (The M1 plan said admins would not see other users' watchlists; that was changed in M4 because the official requirement asks for admin CRUD on all entities.)

## Folder structure

See the tree in `README.md`. Backend folders (`routes`, `services`, `dao`, `middleware`, `config`, `logs`, `public`) exist from M1. `dao/`, `config/` and `tests/` contain code since M2; `routes/`, `services/` and `public/` since M3; `middleware/` since M4. `backend/logs/` receives `info.log` and `error.log` at runtime (git-ignored). `frontend/js/data/` (mock data) was removed in M4. `backend/vendor/` (Composer) and `backend/config/config.php` are git-ignored. `database/erd/erd.md` is the ERD; `docs/` holds `PLAN.md` and `AI_LOG.md`.

## Naming conventions

- JS: `camelCase` for variables and functions, `PascalCase` for classes, `kebab-case.js` file names. View files are `<screen>-view.js` and export `render<Screen>View(container, route)`.
- PHP: `PascalCase` classes, one class per file named after the class (`UserDao.php`, `UserService.php`), `camelCase` methods.
- MySQL: `snake_case`, plural table names (`users`, `watchlist_items`), `id` primary keys, `<table_singular>_id` foreign keys.
- REST: plural nouns (`/titles`, `/watchlist-items`), standard verbs, JSON in and out.
- Git branches: `milestone1` … `milestone5`.

## Coding standards

- Keep files small and single-purpose. Comment *why*, not *what*. Beginner-friendly code beats abstraction.
- Escape every dynamic value placed in HTML (`esc()` in `frontend/js/utils/dom.js`). Never put raw user input into `innerHTML`.
- Accessibility: labelled form fields, visible focus, keyboard-operable controls, sufficient contrast, `aria-*` where needed.
- Responsive: desktop, tablet and phone layouts must keep working. Breakpoints are in `responsive.css`.
- No large files of copy-pasted code. Do not create empty files just to fill the structure.

## Security rules

- **Never commit secrets**: DB credentials, JWT secret, TMDB token. They go in `backend/config/config.php` (git-ignored). Commit only `config.example.php` with placeholders.
- `logs/` contents and `vendor/` are git-ignored.
- Passwords: hash with `password_hash()`, check with `password_verify()`; never store or log plaintext. The frontend keeps only the JWT in `localStorage` (never a password); the typed password is cleared after the login request.
- JWT secret: `jwt.secret` in the git-ignored `config.php`, at least 32 random characters; `AuthService::jwtSettings()` refuses a placeholder or short secret. A token payload holds only `sub`, `role`, `iat`, `exp`.
- Login answers the same 401 message for an unknown e-mail and a wrong password. Every 401/403, failed login and server error is logged in `logs/error.log`, without passwords or tokens.
- All SQL through PDO prepared statements.
- Authorization is decided by the backend (middleware + ownership checks). Hiding the Admin link or buttons in the frontend is only a convenience. The M1 "Preview role" switch was removed in M4.
- Error responses must not leak stack traces, SQL or file paths. Log details server-side.
- TMDB token stays on the server (`tmdb.api_read_token` in the git-ignored config, placeholder `CHANGE_ME` in `config.example.php`). The browser never calls TMDB directly. The token is sent in an HTTP header, never in a URL, log or response.
- Known weaker points (documented in README): token in `localStorage`, no server-side logout, no rate limiting of logins. Do not describe the app as production-ready.

## Data honesty rules (important)

- **Never present fake or mock data as real.** Since M4 the frontend has no mock data at all; everything comes from the API. The database sample data is fictional and documented as such. Do not invent TMDB responses, ratings, posters, URLs, test accounts or deployment links.
- A success message may only be shown after the backend answered with success. Do not add buttons that do nothing.
- A failed external API call must show an error state, never an empty result.
- Never claim a repository, push, collaborator invite, pull request, deployment or test run exists or passed unless it was actually done and verified.
- No static or hard-coded application data may be added to the frontend (M4 rule; constants such as the list of watchlist statuses and the API base URL are configuration, not data).

## Git and milestone rules

- One branch per milestone: `milestone1` … `milestone5`. Commit that milestone's work only on its branch.
- Before the deadline: open a pull request and add the GitHub user `ibu-web-programming2001` as collaborator **and** reviewer (the collaborator invite must be sent well before the deadline; weekend-before requests are not accepted).
- **Never merge a milestone branch into `main`.** The reviewer merges. Normally start the next milestone branch after the previous one is merged. Exception, decided by the student: `milestone2` was created from `origin/milestone1` while the M1 pull request was still open; never rewrite or merge the M1 branch because of that.
- Use meaningful commit messages. Review the staged files before every commit. Never force-push or rewrite history.
- `AGENTS.md` and `docs/AI_LOG.md` must be updated in every milestone (−0.25 points otherwise).
- Submitting the topic and repository link through the LMS form is a manual step for the student.

## Testing expectations

- Run `node --check` on changed JS files and exercise the app in a real browser (console must stay clean) before declaring work done.
- For DAO work: import `database/cinetrack.sql` into a fresh database and run `php backend/tests/dao_test.php`. Add checks there when a DAO changes.
- For backend work: test each endpoint, including the 400, 401, 403, 404 and 500 paths. `php backend/tests/api_test.php` (sends every request as the sample admin) and `php backend/tests/auth_test.php` (registration, login, JWT, 401/403, ownership, error handler, log lines) need DB + config, start their own servers on ports 18001/18002/18099, use a FAKE TMDB server and must end with "0 failed"; run `dao_test.php` too. Shared helpers are in `backend/tests/helpers.php`. Re-import `database/cinetrack.sql` before running them if an earlier run was interrupted.
- Never run a deliberately broken version of the code against the student's real database: a disabled permission check lets destructive test requests through (this happened once in M4, see `docs/AI_LOG.md`). Keep `openapi.yaml` valid (an OpenAPI validator) and in sync with the routes.
- TMDB: tests use a fake server and prove nothing about the real TMDB; say so. Never put a real token in the repository, a test, a log or a response.
- Report only checks that were actually run, and say what was not verified.

## Instructions to future AI assistants

1. Inspect the repository and read `docs/PLAN.md` first. Preserve existing work; do not delete or overwrite files without being asked.
2. Do not start the next milestone on your own.
3. Explain what you built in plain language, and help the student prepare to explain it.
4. Record your work in `docs/AI_LOG.md`, including real mistakes you made. Never fabricate mistakes or claim the student fixed something they did not.
5. Update this file when you change the architecture.
