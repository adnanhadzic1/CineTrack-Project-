# AI usage log

One section per milestone. The student is responsible for understanding and being able to explain all code.

## Milestone 1 – Setup, static frontend, ERD

### AI tool and purpose

- **Tool:** Claude (Claude Code, model Claude Sonnet 5.5).
- **Used for:** planning the five milestones; generating the project structure, the static SPA (HTML/CSS/JS), mock data, the draft ERD and the documentation; writing and running a browser test script.

### Main prompts and tasks

1. A long "master prompt" asking Claude to act as engineer/architect/designer/QA, read the university requirements document, plan all five milestones, and **implement only Milestone 1**, without inventing backend, authentication, API or deployment claims.
2. A follow-up prompt asking Claude to finish the M1 documentation, audit the work against the official requirements document, handle the FlightPHP installation problem honestly, and prepare the `milestone1` commit without starting M2.

3. A request to make the app viewable locally, verify it visually and prepare the repository, without inventing a GitHub URL, API keys or AI mistakes.
4. A two-phase request: first a read-only audit (code, CSS, design, accessibility, documentation), then approval to implement chosen fixes in groups (copy, bugs, readability, restrained CSS), with rules such as no commit, no merging of stat cards, no serif font.
5. Requests to finish the remaining safe items in one pass, to build a ZIP of the project, and to check the structure and ERD against the official requirements document.

Tool: only Claude (Claude Code) was used for generation. No other AI tool is recorded in the available evidence.

### What the AI produced

| Area | Files |
|------|-------|
| Repository setup | `.gitignore`, folder structure, `backend/composer.json`, `backend/config/config.example.php`, per-folder READMEs |
| SPA core | `frontend/index.html`, `css/styles.css`, `css/responsive.css`, `js/app.js`, `js/router.js`, `js/state.js` |
| Mock data and API foundation | `js/data/mock-data.js`, `js/services/api-service.js` (disabled, throws on use) |
| Screens | `views/*.html` and `views/*-view.js` (see the follow-ups below) (login, register, dashboard, discover, watchlist, reviews, profile, admin) |
| Components and helpers | `js/components/*.js`, `js/utils/*.js` |
| Planning and docs | `database/erd/erd.md`, `docs/PLAN.md`, `README.md`, `AGENTS.md`, this file |

### How the results were reviewed and tested

Performed by Claude in its sandbox (not by the student):

- `node --check` on all JavaScript files (24 at first, 25 after `template-service.js` was added).
- A Playwright (Chromium) script that exercised navigation without reload, dashboard counts, search, filters, sorting, modals, watchlist actions, review validation, profile validation, admin actions, login and register validation, the mobile drawer, horizontal-overflow checks at three viewport sizes, and the browser console. This script lived only in the AI's temporary sandbox and **is not in the repository**, so the student cannot re-run it from a clone. Its results are not reproduced here.
- Screenshots of the dashboard, discover, admin and the phone modal were viewed.

**Student review:**

- The student reported in chat that they ran the app manually and checked its main functions, and that these worked normally. No defects were reported. (This is the student's own statement; Claude did not witness it.)
- Not recorded as done: a documented line-by-line reading of `state.js`, `router.js`, `app.js` and a view, and preparation to explain the ERD junction table and unique constraints. These remain for the student before the defense; they are not claimed as done.

### Cases where the AI made a mistake or produced poor code

> The course asks for at least two genuine cases per milestone. Nine cases are listed and all really happened. Cases A to G were found by Claude itself while reviewing or testing its own output; they are not the student's discoveries. Cases H and I were noticed by the student in Claude's reports (the conversation history supports this) and corrected by Claude.

**Case A – duplicate import (found by the AI, before running the code)**
- *What was wrong:* when writing `title-modal.js`, the AI imported `confirmDialog` from `modal.js` in a second, separate import statement. Importing the same name twice in one module is a syntax error and would have broken the whole details modal.
- *How it was noticed:* the AI re-read the file right after writing it.
- *Fix:* merged it into one import (`import { openModal, confirmDialog } from './modal.js'`). `node --check` passed afterwards.

**Case B – cancelling a removal left the user without a dialog (found by the AI, in design review)**
- *What was wrong:* in the title details modal, "Remove" opens a confirmation dialog. Opening a dialog closes the current one, so pressing Cancel would have left the user with no modal at all, which is confusing.
- *How it was noticed:* the AI traced the modal open/close logic while writing the component.
- *Fix:* when the confirmation is cancelled the details modal is reopened. The path was checked later in the browser script, but that script is not in the repository, so the student should check it by hand (open a title from the watchlist, Remove, Cancel).

**Case C – the test suite initially reported failures that were test mistakes (found by the AI)**
- *What was wrong:* the first browser-test run showed 92/96 and then 95/96 checks passing. The failures were wrong test assumptions (a check that ran before the page was drawn, an expected error count that was wrong, and not waiting for the 0.2 s mobile-drawer animation). None were application bugs.
- *How it was noticed:* the AI inspected each failure, and reproduced the drawer case separately to confirm the drawer really opened.
- *Fix:* the tests were corrected to wait for the right element and to expect two login errors. Lesson recorded: a failing check needs investigation, and so does a passing one.

**Case D – watchlist progress stayed at 100% (found by the AI in a later audit)**
- *What was wrong:* changing a title from Completed back to Watching kept the old 100% progress, and Planned to Watching showed "0% watched".
- *Fix:* `setWatchStatus` in `state.js` now remembers the previous status and resets progress when going from Completed to Watching. Views show "No progress logged yet" when nothing is logged. Re-checked in the browser.

**Case E – role preview survived logout (found by the AI in a later audit)**
- *What was wrong:* after choosing Admin in the role preview and logging out, the next session still showed Admin.
- *Fix:* `app.js` resets the preview role to User when an auth screen is shown.

**Case F – login/register panel was offset, and a keydown listener piled up (found by the AI in a later audit)**
- *What was wrong:* the app-wide `#main` padding also applied to the login/register layout, shifting the left panel. Separately, the mobile menu added a new Escape-key listener on every render.
- *Fix:* the padding rule is scoped to `.app-main #main`; `navigation.js` registers one keydown listener and only swaps its handler.

**Case G – an AI "improvement" that broke the layout (found by the AI, reverted)**
- *What was wrong:* `nowrap` on admin table names made the table wider than its wrapper and clipped the Delete button.
- *Fix:* the change was fully reverted and replaced by a check that every column fits without inner scrolling.

**Case H – the `views (HTML templates)` requirement was documented as an open question instead of being met (noticed by the student, corrected by Claude)**
1. *Requested:* the course document says the frontend folders are "css, js, views (HTML templates), static assets".
2. *What the AI did differently:* the first version put the screens in `frontend/js/views/` as JavaScript only. When Claude later audited the structure, it moved the files to `frontend/views/` and marked the HTML-template wording as "NEEDS MY INPUT" (a question for the instructor) rather than resolving it.
3. *How it was noticed:* the student read the report and wrote that the problem should be solved, "not only recorded as an ambiguity".
4. *Correction requested:* make the project meet the literal requirement without breaking the SPA, without duplicate or unused files.
5. *What changed:* nine real `.html` templates in `frontend/views/`, a `template-service.js` that loads them, and the eight view modules now draw them (details in the section "HTML templates for the views").
6. *How it was checked:* 127-check browser script unchanged and passing; every template requested from the server and used by a view; 9 routes at three widths with no console errors, failed requests or overflow; a blocked template shows an error message.

**Case I – developer/milestone wording and look-alike blocks in the user interface (noticed by the student, corrected by Claude)**
1. *Requested:* a finished-looking prototype for users.
2. *What the AI did differently:* it left explanatory notes aimed at the developer inside the screens (for example the role-preview text mentioning a later milestone, "mock data" notices, a disclosure box about future admin access), and several dashboard blocks looked alike.
3. *How it was noticed:* after Claude's audit report the student listed these two problems to investigate (repeated card styling, milestone/developer text in the UI).
4. *Correction requested:* find and plan the removal of that text, keep the dashboard design, do not merge the stat cards.
5. *What changed:* the notices and the disclosure box were removed or shortened, wording was made user-facing (technical notes stay in README, comments and AI_LOG), and the stat cards were kept separate.
6. *How it was checked:* a text search of the UI sources for milestone, backend, TMDB, JWT and mock wording (clean outside comments and the mock data file), and the browser script.

**What the student reported:** after running the app manually, the student said the main functions work normally. No other student-found bug is recorded, and cases A to G were found by Claude, not by the student.

### Limitations of this AI-assisted work to be aware of

- Packagist was unreachable from the AI's sandbox, so FlightPHP was **not** installed and the version in `composer.json` is unverified.
- Browser tests ran in Chromium only, and the script is not in the repository. No Firefox, Safari or real-device testing was done.
- TMDB's current attribution rules were not checked in M1, because no TMDB data is used yet.

### Follow-up audit and cleanup (after the first M1 commit)

At the student's request Claude audited the finished M1 and, in the working tree (not yet committed), made these changes: removed milestone/developer wording from the user interface, fixed the bugs in cases D to F, replaced nested ternaries in the login and register validation with if / else if, removed unused helpers (`qs`, `qsa`, `debounce`) from `utils/dom.js`, raised the contrast of form-field borders and empty rating stars, and corrected an inaccurate contrast comment in `styles.css`. The student should read the diff (`git diff`) before committing.

### Structure and ERD alignment (second follow-up)

- **`frontend/views/`:** the course document lists a `views` folder among the frontend folders. Claude first moved the eight view modules from `frontend/js/views/` to `frontend/views/`. That folder then held only JavaScript, which does not literally match "views (HTML templates)". See the next section for the fix.
- **`titles.tmdb_id`:** the ERD said NOT NULL, but the mock titles and titles created in the admin prototype have `tmdbId: null`. Claude changed the ERD so `tmdb_id` is nullable (NULL means the title was added by an admin; MySQL allows several NULLs in the unique index on `tmdb_id, media_type`). No SQL was written; the real schema belongs to M2.
- These were found and changed by Claude when checking the structure against the requirements document, not by the student.
- The student's code-reading review (see "Student review" above) is not recorded as done.


### HTML templates for the views (fourth follow-up)

At the student's request to satisfy the wording "views (HTML templates)" literally instead of documenting it as an open question, Claude added nine real HTML files to `frontend/views/` (`login`, `register`, `dashboard`, `discover`, `watchlist`, `reviews`, `profile`, `admin`, `admin-forbidden`) and `js/services/template-service.js`, which loads them once at start-up and fills `data-icon`, `data-bind` and `data-slot` placeholders. The eight view modules now draw their page layout from the template instead of a long template string; lists, tables, cards and modals are still built in JavaScript. `app.js` waits for the templates before starting the router and shows a message if one cannot be loaded. Also added: a `.slot { display: contents; }` CSS rule; `AGENTS.md` now describes the templates and states that `template-service.js` is the only non-backend `fetch`. The helper `passwordFieldHtml` in `utils/forms.js` became unused and was removed.
- **Checks run by Claude after this change:** `node --check` on all JS files; all relative imports resolve; every template is referenced by a view; the 127-check browser script (unchanged) passed; all 9 routes at 1280, 820 and 390 px with no console errors, no failed requests, no horizontal overflow, and no page reload while navigating; a forced 404 on `login.html` shows the error message; screenshots of dashboard, discover and profile were looked at.
- **Not verified:** whether the instructor accepts HTML files fetched at run time as "views (HTML templates)" (this is the closest literal match, but his opinion was not asked); Firefox, Safari and real phones.
- This change was made by Claude, not by the student.

### Compliance audit against the requirements document (third follow-up)

Claude re-read `Project Requirements Milestones and Deadlines.docx` (Milestone 1 section) and checked the repository. The "Lab 01" instructions were **not available** in this environment and were not read. Checks run by Claude: `node --check` on all 24 JS files; a script confirming all 94 relative imports resolve; `index.html` references exist; `composer.json` is valid JSON and `config.example.php` has no PHP syntax errors; no secrets found by a pattern search; the ERD Mermaid block parses (mermaid 10.9.1) and its 6 entities, 6 relationships and 6 foreign keys agree; all 9 routes were opened at 1280, 820 and 390 px with no console errors, failed requests or horizontal overflow; the 127-check browser script passed (temporary script, not in the repository). The only change was a documentation note in `database/erd/erd.md` mapping mock-data field names to ERD column names.

### Submission status of this log

Complete from the evidence available: tools, prompts, outputs, checks, nine cases (seven found by Claude, two noticed by the student and corrected by Claude), limitations. Not claimed: any bug found by the student by reading code, a student code review, or tests run by the student other than the manual run they reported.

---

## Milestone 2 – Database and DAO layer

### AI tool and purpose

- **Tool:** Claude (Claude Code, model Claude Sonnet 5.5) again. No other AI tool is recorded.
- **Used for:** the MySQL schema and sample data, the PDO connection class, `BaseDao` and six DAO classes, a plain PHP test script, and the documentation updates.

### Main prompts and tasks

1. A long M2 prompt listing the official requirements (database, at least five entities, SQL export with sample data, DAO layer with a reusable base class, PDO, prepared statements, credentials in a git-ignored config file), the architecture limits (no routes, services, JWT, TMDB or frontend integration), the tests to run and the documentation to update. It also required that the work should start only after M1 was merged.
2. A change of decision by the student: do **not** wait for the M1 pull request. Connect to the student's GitHub repository, check that `origin/milestone1` contains the complete M1, and create `milestone2` from it. Keep the code simple enough for a beginner to explain, do not merge pull requests, do not force-push.

### Git starting point

The repository `https://github.com/adnanhadzic1/CineTrack-Project-` was cloned read-only. `origin/main` was at `4d3e30a` ("Initial commit") and `origin/milestone1` at `23bb3d5` ("Merge remote main history into milestone1"). Its files were compared with the finished M1 working tree from the earlier sessions: the only difference was one README line (the repository URL). `milestone2` was created from `origin/milestone1` (`23bb3d5`). The M1 branch and its pull request were not touched. Claude had no GitHub login in its environment, so it could not push; see the final report of the session for what the student has to do.

### What the AI produced

| Area | Files |
|------|-------|
| Database | `database/cinetrack.sql` (6 tables, keys, constraints, indexes, fictional sample data taken from the frontend mock data) |
| PDO connection | `backend/config/Database.php`, `backend/config/config.example.php` (placeholders only) |
| DAO layer | `backend/dao/BaseDao.php`, `UserDao.php`, `TitleDao.php`, `GenreDao.php`, `TitleGenreDao.php`, `WatchlistItemDao.php`, `ReviewDao.php` |
| Test | `backend/tests/dao_test.php` |
| Docs | `README.md`, `AGENTS.md`, `docs/PLAN.md`, `database/erd/erd.md`, `backend/README.md`, `backend/dao/README.md`, this file |

The only change to the ERD is a note that lists MySQL details (unsigned ids, string lengths, constraint names); no entity or relationship was changed. Sample data was generated from `frontend/js/data/mock-data.js` by a throw-away script (not in the repository); the five sample users got bcrypt hashes of one local demo password that is written in the SQL header.

### How the results were reviewed and tested

Performed by Claude in its sandbox, not by the student:

- `php -l` on every PHP file (no syntax errors).
- A real database: MariaDB 10.11 was installed in the sandbox (MySQL itself was not available). `database/cinetrack.sql` was imported into a fresh database and imported a second time (re-import works).
- `php backend/tests/dao_test.php` against that database: **87 checks passed, 0 failed**, run twice (once on the first import, once after dropping the database and importing again). The script checks: the six tables and InnoDB; six foreign keys, all `ON DELETE CASCADE`; five unique indexes; sample data counts; bcrypt hashes; create, read by id, read by filter or relationship, update and delete for every DAO; rejected duplicates (e-mail, genre name, TMDB id with media type, watchlist entry, review, genre twice on a title); rejected invalid foreign keys, ENUM values and CHECK values (rating, progress); several titles without `tmdb_id` allowed; quotes, `%`, backslashes, Unicode and an SQL-injection-like text stored as plain text; unknown or injected column names rejected; no `password_hash` in normal user reads; cascade deletes for genre, title and user; the transaction in `replaceForTitle` rolls back on an error; test rows removed at the end; a failed login to the database gives a generic message without the password, user name or host.
- **Not verified:** MySQL 8 itself (only MariaDB 10.11), MySQL versions older than 8.0.16, Windows, and PHP versions other than 8.3.6.
- **Not part of M2 and therefore not done:** anything outside the DAO layer (no routes, services, authentication, TMDB or frontend connection). The M1 frontend tests were not re-run for M2 because no frontend file was changed.

**Student review (to be done by the student):** run the three commands in the README on your own MySQL, read `BaseDao.php` and one DAO until you can explain `run()`, `$columns` and why values are passed as `?` parameters, and be able to explain why `TitleGenreDao` overrides three inherited methods. These steps are not recorded as done.

### Cases where the AI made a mistake or produced poor code

All three cases below really happened during this milestone. They were found by Claude itself while running its own test script or reviewing its own code; the student did not find them.

**Case J – the first test script clashed with the DAO's own transaction (found by running the test)**
1. *Requested:* tests that leave the sample data unchanged.
2. *What the AI did:* it wrapped the whole test script in one outer transaction that is rolled back at the end, and also wrote `TitleGenreDao::replaceForTitle()` with its own `beginTransaction()`.
3. *How it was detected:* the first run stopped with `PDOException: There is already an active transaction` at the first call of `replaceForTitle()`.
4. *Fix:* the outer transaction was dropped. The script now removes the rows it created (several are removed by the cascade checks, the rest explicitly) and finishes with a check that the sample data counts are back to 5 users, 14 titles, 12 genres, 12 watchlist items, 6 reviews and 25 genre links. The DAO stayed simple, and the test of the rollback in `replaceForTitle` became a real test of that transaction.
5. *Checked by:* rerunning the script (87 passed).

**Case K – a wrong expectation in the test about PDO attributes (found by running the test)**
1. *What was wrong:* a check wrote `getAttribute(PDO::ATTR_EMULATE_PREPARES) === false`, but PDO returns the integer `0`, so the check failed although the connection was configured correctly.
2. *How it was detected:* 86 of 87 checks passed; the failing one was investigated by printing the real values (`int(0)` and `int(2)`).
3. *Fix:* the test now compares `(int) ... === 0`. The connection code was not changed, and the check was not removed or weakened: it still fails if emulated prepares were turned on.

**Case L – the junction table inherited methods that cannot work (found in self-review, then covered by a test)**
1. *What was wrong:* `TitleGenreDao` extends `BaseDao`, whose `findAll()`, `findById()`, `update()` and `delete()` assume a single `id` column. `title_genres` has none (its key is `title_id` plus `genre_id`), so the inherited `findAll()` would have produced a SQL error and the other three would have been misleading.
2. *How it was detected:* while re-reading the class before running the tests.
3. *Fix:* `findAll()` was overridden with an explicit `ORDER BY title_id, genre_id`; `findById`, `update` and `delete` now throw a `LogicException` that names the right method (`findByTitleId`, `replaceForTitle`, `remove`). Tests cover both.

### Limitations of this AI-assisted work to be aware of

- Tests ran on MariaDB 10.11 only, not on MySQL.
- Claude could not push to GitHub (no login in its environment), so branch `milestone2` exists only in the working copy it used, until the student pushes it.
- The DAOs are generic and trust their caller: validation and business rules belong in the M3 services.
- FlightPHP is still not installed and its version in `composer.json` is still unverified.

## Milestone 3 – Services, REST API, OpenAPI, TMDB

### AI tool and purpose

- **Tool:** Claude (Claude Code, model Claude Sonnet 5.5) again. No other AI tool is recorded.
- **Used for:** six service classes and helpers, the FlightPHP routes and entry point, `TmdbService` and its endpoint, `backend/openapi.yaml`, the Swagger UI page, a fake TMDB server and the API test script, the small "Search TMDB" panel on Discover, and the documentation updates.
- The work needed two sessions because the first one ran out of context. The second started from a summary and re-checked the real state of the repository before continuing.

### Main prompts and tasks

1. A long M3 prompt with the official requirements: services (the only layer that calls DAOs), FlightPHP CRUD routes with JSON and status codes, OpenAPI with Swagger UI, a TMDB service with a backend endpoint and the token only in the backend config. It also set the limits (no JWT, authorization middleware, request logging or full frontend integration, which are M4), the tests to run, the documentation to update and the Git rules (branch `milestone3` from the latest `origin/main`, no merge, no force-push).
2. A resume prompt after the context ran out: audit the real state first, fix the five failing API tests by finding the root cause (not by weakening tests), finish OpenAPI/Swagger, the Discover TMDB feature and the documentation, then test and report honestly.

### Git starting point

`origin/main` was at `69cadb6` ("Merge pull request #2 from adnanhadzic1/milestone2"), which contains the M1 frontend, the schema, the PDO connection and the six DAOs. `milestone3` was created from it. Nothing in `main`, `milestone1` or `milestone2` was changed.

### What the AI produced

| Area | Files |
|------|-------|
| Services | `backend/services/`: `UserService`, `TitleService`, `GenreService`, `TitleGenreService`, `WatchlistItemService`, `ReviewService`, `TmdbService`; helpers `Validator`, `Format`, `ApiException` |
| Routes | `backend/routes/`: one file per entity, `external.php`, `helpers.php`; `backend/public/index.php` (entry point, CORS, JSON errors) |
| Config / start-up | `backend/bootstrap.php`, `backend/config/Config.php`; `Database.php`, `config.example.php` and `composer.json` changed |
| OpenAPI / Swagger | `backend/openapi.yaml` (31 operations), `backend/public/docs/index.html` |
| Tests | `backend/tests/api_test.php`, `backend/tests/fake_tmdb.php` (invented TMDB data, for tests only) |
| Frontend | `views/discover.html`, `views/discover-view.js`, `js/services/api-service.js`, `css/styles.css` (small "Search TMDB" panel) |
| Docs | `README.md`, `backend/README.md`, `AGENTS.md`, `docs/PLAN.md`, this file. The ERD was not changed (no table or relationship changed). |

Three placeholder `README.md` files in `backend/routes`, `backend/services` and `backend/public` were deleted because those folders now contain code.

### How the results were reviewed and tested

Performed by Claude in its sandbox (PHP 8.3.6, MariaDB 10.11, Node, Chromium via Playwright), not by the student. Kept apart as the task asked:

**Run against a real database (MariaDB 10.11, not MySQL):**
- `php -l` on every backend PHP file: no errors. `composer validate`: valid (one warning: no license).
- `php backend/tests/dao_test.php`: 87 passed, 0 failed.
- `php backend/tests/api_test.php`: **133 passed, 0 failed.** It starts the API on a temporary port and sends real HTTP requests: create, read, list, filter, update and delete for all six entities; 400 for invalid or missing fields, wrong types, too-long text, ratings 0/6/"five"/2.5, bad ids, broken JSON; 404 for missing rows; 409 for duplicates (genre name, e-mail, tmdbId+type, watchlist entry, review, link); invalid foreign keys (unknown user, title, genre) listing every bad field; a rejected title creates nothing; cascade deletes; quotes, `%`, backslashes, Unicode and SQL-injection-like text in bodies and search filters stored or searched as plain text; no password or hash in any user response; the password stored as a bcrypt hash; JSON (never HTML) for unknown routes and wrong methods; CORS only for the configured origin; the database has its original row counts afterwards.
- The OpenAPI file validates with `@apidevtools/swagger-parser` (OpenAPI 3.0.3). A script compared it with the route files: 31 operations in the spec, 31 in the routes, no differences.
- Swagger UI page: opened in headless Chromium at `http://localhost:8001/docs/`; it showed "CineTrack API 1.0.0", all 31 operations in 7 groups, no JavaScript errors, and "Try it out" on `GET /genres` returned the real genres. **Limit:** the sandbox cannot reach the CDN (`cdn.jsdelivr.net`), so the two CDN files were served from a local npm copy of the same pinned version (`swagger-ui-dist@5.17.14`) by intercepting the requests. The real CDN load has not been tested.
- Frontend Discover panel (Chromium): empty box message, results, upstream-error message, timeout message, "backend not running" message, attribution text; the old mock search still works; all eight routes at 1280, 820 and 390 px without horizontal overflow or console errors. (The old M1 browser script is still not in the repository.)

**Run against a FAKE TMDB server only (mocked, not real TMDB):** all TMDB checks in `api_test.php`: search and details, removal of non-movie results, clean fields, 504 on timeout (and that the request really stops after the 1 s limit), 502 for HTTP 500 and for invalid JSON, 503 for rate limit, wrong token, unreachable host and missing or placeholder token, 404 for unknown title, 400 for bad input, and that the token never appears in a response or in the error log.

**Not tested at all:**
- **The real TMDB API.** No token was available. The TMDB code is written against TMDB's documented endpoints (`/search/multi`, `/search/movie`, `/search/tv`, `/movie/{id}`, `/tv/{id}`, Bearer read token), but that documentation was not checked against a live response. Live testing is blocked until a token is put in `backend/config/config.php`.
- MySQL 8 itself, Windows, PHP versions other than 8.3.6, Firefox/Safari/real phones.
- `composer install` from Packagist: Packagist was unreachable, so FlightPHP 3.19.5 was installed from a GitHub clone through a local Composer path repository. No `composer.lock` exists.
- 401 and 403: not applicable before M4 (no authentication), so no test exists.

### Cases where the AI made a mistake or produced poor code

All cases below really happened. Claude found each one itself by running the code or a tool; the student did not find any of them.

**Case M – error responses came back as HTTP 200 with an empty body (found by calling the API)**
1. *Requested:* every error as JSON with the right status code.
2. *What the AI did:* the first `respondError()` used `Flight::json()` inside FlightPHP's error handler.
3. *How it was detected:* `curl` on `/titles/abc` and `/titles/9999` returned status 200 and no body.
4. *Fix:* `respondError()` now uses `Flight::jsonHalt()`, which sends the response and stops. A `methodNotFound` handler was added because wrong HTTP methods also gave no JSON. Rechecked: 400, 404 and 405 now return the JSON error body, and `api_test.php` checks these.
5. *Learned:* a helper that "returns JSON" can still send nothing; only a real HTTP request shows what the client receives.

**Case N – the specification was served at a URL PHP's built-in server never passes to the app (found with the Swagger test)**
1. *What the AI did:* it added the route `GET /openapi.yaml`, and its API test checked that URL.
2. *How it was detected:* that check failed. After the file existed it still failed, and Swagger UI showed "Failed to load API definition – Not Found /openapi.yaml". The PHP server log said `404 ... No such file or directory`.
3. *Cause:* `php -S` treats a URL that ends in a file extension as a file; if the file does not exist it answers its own HTML 404 and never starts the application.
4. *Fix:* the route is now `GET /openapi` (the content type is still YAML); the Swagger page, the test and the documentation were changed, and the reason is written in `index.php`, `AGENTS.md` and `backend/README.md`.
5. *Learned:* a development server can behave differently from the production web server; a browser test of the documentation page caught what a file-existence check would not.

**Case O – four "TMDB" test failures came from the test setup, and the test helper leaked processes (found from the failing run and `pgrep`)**
1. *What happened:* the first full run gave 128 passed, 5 failed. Four failures (upstream 500, invalid JSON, 404 details, and the same 500 case through the API) all came directly after the test that makes the fake TMDB sleep 3 seconds. The fake server was started with PHP's built-in server, which handles one request at a time, so the next request waited behind the sleeping one and timed out (504 instead of 502 or 404).
2. *How it was detected:* looking at which tests failed and in what order; `TmdbService` itself was read again and was correct. The fifth failure was the missing `openapi.yaml` (Case N). Separately, `pgrep -af "php -S"` showed test servers still running after the test, because the helper terminated the `sh -c` wrapper and not PHP.
3. *Fix:* the fake server is started with `PHP_CLI_SERVER_WORKERS=4`, and the helper starts servers with `exec php -S …` so that `proc_terminate` stops PHP itself. **No assertion was changed, deleted or weakened**; the fix is in the test environment, because the code under test was not defective. This is a deviation from "fix the implementation, not the tests", recorded here on purpose.
4. *Result:* 133 passed, 0 failed, and no server processes left.

**Case P – the first OpenAPI file was invalid YAML-for-OpenAPI (found by the validator)**
1. *What the AI did:* wrote a description with a comma inside an inline `{ … }` mapping (`description: TMDB average rating 0-10, one decimal`). YAML reads the comma as the start of a new key.
2. *How it was detected:* the validator reported more than fifty errors, all caused by that one line.
3. *Fix:* the text is quoted. The validator then passed.

**Case Q – a wrong argument in `WatchlistItemService::update` (found while re-reading, before any test)**
The first version passed a wrong fourth argument (the "is this an update" flag) to `cleanProgress()`; it is now `true`. Claude noticed it while writing the method and fixed it before running anything; the tests for status, progress and note updates cover that method now. This was a small slip, listed for completeness.

### Limitations of this AI-assisted work to be aware of

- The TMDB integration has never run against the real TMDB.
- The API has no authentication or authorization; it is open until M4. `userId` is taken from the request, which is acceptable only until M4.
- Tests ran on MariaDB 10.11 and PHP 8.3.6 only.
- Swagger UI depends on a CDN; this was tested only through a local copy of the same version.
- The attribution text under the TMDB panel was written from general knowledge; TMDB's current attribution rules were not checked.
- A "Search TMDB" result card cannot yet be added to the watchlist; that belongs to the M4 integration.

### Student review (to be completed by the student – nothing here is recorded as done)

- [ ] Run `cd backend && composer install`, then `php backend/tests/dao_test.php` and `php backend/tests/api_test.php` on your own machine and write down the results (MySQL, your PHP version).
- [ ] Create a free TMDB account, put your **API Read Access Token** in `backend/config/config.php`, then run `curl "http://localhost:8001/external/titles/search?query=matrix"` and use the Discover panel. If the real answer looks different from what `TmdbService` expects, tell me; this is the only way to confirm the live integration.
- [ ] Open `http://localhost:8001/docs/` with internet access and try a few endpoints.
- [ ] Check TMDB's current attribution and logo rules and adjust the text under the panel if needed.
- [ ] Read `Validator.php`, one service (for example `ReviewService.php`), one route file and `TmdbService.php` until you can explain the flow Frontend → FlightPHP route → service → DAO → MySQL → JSON, why services are the only layer that calls DAOs, and what `ApiException` is for.
- [ ] Add your own reflections to the README if the course requires personal ones.

## Milestone 4 – Authentication, authorization, middleware, connected frontend

### AI tool and purpose

- **Tool:** Claude (model Claude Opus 5.5), in a Claude chat session with a Linux sandbox (shell, PHP 8.3.6, MariaDB 10.11, Node.js, headless Chrome through Playwright).
- **Used for:** implementing the whole of M4 (backend and frontend), writing the tests, running them, and updating the documentation.

### Main prompts and tasks

1. The student first asked to recover an earlier M4 from a different Claude account (commit `7038496`, reported as tested but never pushed). Claude checked the GitHub repository (`git ls-remote`): that commit and a `milestone4` branch did not exist there, and no files had been attached, so nothing could be recovered. Claude did not pretend to have it.
2. The student then pasted the original M4 prompt and the exact M4 requirements from the official document "Project Requirements, Milestones and Deadlines.docx" (authentication, authorization, middleware, the exact `info.log` / `error.log` contents, connected frontend, AI documentation, configuration and security, a PASS/FAIL checklist), and chose **"implement M4 now from main"** when asked whether to wait for the old work. **This M4 is therefore a new implementation on `main` at `e527bd1`; none of the code of the earlier attempt was used.**

### What the AI produced

| Area | Files |
|------|-------|
| Auth backend | `backend/services/AuthService.php`, `backend/services/Jwt.php`, `backend/routes/auth.php` |
| Middleware | `backend/middleware/AuthMiddleware.php`, `RoleMiddleware.php`, `RequestLogger.php`, `ErrorHandler.php`, `README.md` |
| Logging | `backend/services/Logger.php`; logging added to `TmdbService.php` and `config/Database.php` |
| Protection of the M3 routes | all files in `backend/routes/` (`->addMiddleware(...)`, ownership checks), helpers in `routes/helpers.php`, `public/index.php`, `bootstrap.php` |
| TMDB import | `TitleService::importFromTmdb()`, `POST /external/titles/import`, `posterPath` in TMDB results |
| Config template | `backend/config/config.example.php` (JWT secret instructions, `app.timezone`) |
| Frontend | `js/services/api-service.js`, `js/state.js`, `js/app.js` (rewritten); `views/discover-view.js`, `views/admin-view.js`, `views/profile-view.js`, `js/components/title-modal.js` (rewritten); smaller changes in the other views, `navigation.js`, `toast.js`, `review-form.js`, `movie-card.js`, `utils/dom.js`, templates and CSS; `js/data/mock-data.js` deleted |
| Tests | `backend/tests/auth_test.php` (new), `backend/tests/helpers.php` (new, shared), `backend/tests/api_test.php` (now logs in as the admin, checks the new log files) |
| Docs | `backend/openapi.yaml` (auth endpoints, bearer security, 401/403 on every protected operation), `README.md`, `backend/README.md`, `docs/PLAN.md`, `AGENTS.md`, this section |

Design decisions the student should be able to explain: the JWT helper is hand-written (Packagist was unreachable in the sandbox, and it keeps the number of libraries low); the token is stored in `localStorage` (simple, survives a refresh; weaker against XSS than an HttpOnly cookie); `AuthMiddleware` reads the user from the database on every request (so deactivation works at once); request logging uses `register_shutdown_function()` (error answers end with `exit`); admins have CRUD on every user's watchlist and reviews (the official requirement), which changes the M1 plan.

### How the results were reviewed and tested

Performed by Claude in its sandbox (not by the student), on MariaDB 10.11 and PHP 8.3.6, with FlightPHP v3.19.5 cloned from GitHub into `backend/vendor` because Packagist was blocked:

- `php -l` on every PHP file and `node --check` on every JavaScript file; a small script that checked that every name imported in the frontend is really exported by the imported module.
- `php backend/tests/dao_test.php`: 87 passed, 0 failed.
- `php backend/tests/api_test.php`: 135 passed, 0 failed (all M3 checks, now sent with an admin token, plus two new log checks).
- `php backend/tests/auth_test.php`: 80 passed, 0 failed (registration, login, JWT tampering/expiry/other secret, every admin-only route as a user = 403, ownership, admin rules, TMDB import, database error and unhandled exception answered as safe JSON, every required log line).
- **Negative control:** the role check in `RoleMiddleware` was disabled on purpose and `auth_test.php` was run again: it reported 8 failures, so the tests really detect a missing permission check. The file was then restored (`git diff` showed no change).
- A Playwright script in headless Chrome (**not in the repository**, like in M1) clicked through the real app with the real API and the fake TMDB server, and checked every change in the database afterwards: 53 passed, 0 failed (login errors, JWT on every request, 403 page, watchlist, reviews, TMDB search and import, profile, 401 redirect, every admin CRUD action, registration, no console errors). Screenshots of the dashboard, admin panel, title details and phone layouts were viewed; the M1 design is unchanged.
- The OpenAPI file was loaded with a YAML parser, every `$ref` was resolved, and the security and response codes of every operation were listed and compared with the routes.

### Cases where the AI made a mistake or produced poor code

All cases below happened in this M4 session.

**Case R – the OpenAPI update forgot 401 on several protected operations (found by listing every operation)**
1. *What the AI did:* it added `security` and the 401/403 responses with a script that decided "is 401 already there?" by looking at the previous 25 lines. That window reached into the previous operation.
2. *How it was detected:* a second script listed, for every operation, whether it has `security` and which response codes it has. `GET /users`, `DELETE /titles/{id}`, `PUT /watchlist-items/{id}` and others had a lock but no 401.
3. *Fix:* the inserted lines were removed and added again by a script that tracks the current operation; the listing was run again and was correct.
4. *Learned:* a generated change to a long file must be checked with a full listing, not by looking at a few places.

**Case S – a test run changed the sample data in the development database (found by a database query)**
1. *What the AI did:* for the negative control (above), it disabled the role check and ran `auth_test.php` against the normal development database. Without the check, the "a normal user gets 403" requests really ran, including `DELETE /users/1` and `DELETE /genres/1`.
2. *How it was detected:* right after the run Claude queried the database: `users` had 4 rows instead of 5, and the query for genre 1 ("Drama") returned nothing.
3. *Fix:* `database/cinetrack.sql` was imported again and all three test scripts were run again (all passed). A rule was added to `AGENTS.md`: never run deliberately broken code against the real database.
4. *Learned:* a test that checks "this is forbidden" becomes destructive when the protection is missing; such experiments need a throw-away database.

**Case T – a browser test failed because it read an old message (found with a small debug script)**
1. *What happened:* the browser test reported "admin creates a user" as failed and then crashed. The test waited for "a toast", but the "Welcome back" toast from the login was still on screen, so it continued before the new user existed.
2. *How it was detected:* a short script repeated the steps and printed the toast texts: only "Welcome back, Alex Admin!" was there.
3. *Fix:* the test now removes old toasts after each login. The app code was not changed, because the app was working; this is a test-setup fix, recorded on purpose.

**Case U – a log check in `auth_test.php` tested nothing useful (found while re-reading, before the first run)**
The first version of the check "error.log: external API failures" asserted that a TMDB **404** was *not* written as a failure. That proves nothing about failures. It was replaced by a real failure (the fake TMDB answers 500, the API answers 502) and a check for the line `External API failure: TMDB GET /search/multi - HTTP 500`.

**Case V – small documentation slips (found from command output)**
- A `sed` command meant to update the comment at the top of `routes/genres.php` targeted line 1, which is `<?php`, so nothing changed. The printed file head showed it; the command was repeated for line 2.
- A comment in `routes/titles.php` said "Discover works without logging in", which is wrong for the frontend (every app page needs a login; only the API reads are public). It was corrected.
- The Python script that was supposed to update `README.md` stopped with a syntax error (a string opened with `"""` and closed with `'''`). Nothing had been written; `git diff` confirmed the file was unchanged, and the README was then written as a whole file.

**Case W – the time-zone line could crash the API without `config.php` (found while re-reading)**
`bootstrap.php` first called `date_default_timezone_set(Config::get()...)` directly. Without `config.php` this throws before the JSON error handler exists, so PHP could print an HTML error page. It is now wrapped in `try/catch`, and the first request then fails with a clean JSON 500.

### Limitations of this AI-assisted work to be aware of

- The TMDB integration (search, details, import) has still never run against the real TMDB; only the fake server was used.
- Only MariaDB 10.11, PHP 8.3.6 and Chrome were used. `composer install` from Packagist was not possible in the sandbox; the student must run it.
- The browser test script is not in the repository.
- Token in `localStorage`, no server-side logout, no login rate limiting, hand-written JWT class (documented in the README).
- The earlier M4 from the other Claude account was never seen, so nothing in this log describes it.

### Student review (to be completed by the student – nothing here is recorded as done)

- [ ] Run `cd backend && composer install`, re-import the database, add a JWT secret to `config.php`, and run `dao_test.php`, `api_test.php` and `auth_test.php` on your machine. Write down the results.
- [ ] Put your real TMDB token in `config.php`, search a title on Discover and click "Add to watchlist". Tell me if anything differs from the fake server.
- [ ] Do the steps in the README section "Testing login and registration by hand" and keep `tail -f backend/logs/info.log backend/logs/error.log` open while you do it, so you have seen every log line before the defense.
- [ ] Read `Jwt.php`, `AuthMiddleware.php`, `RoleMiddleware.php`, `routes/watchlist-items.php` and `frontend/js/services/api-service.js` until you can explain: what is in a JWT and why it cannot be changed, where 401 and 403 come from, and why hiding the Admin button is not security.
- [ ] If your own review finds an AI mistake that is not listed above, add it here in your own words (the course asks for at least two; Cases R–W above are real ones from this session).
