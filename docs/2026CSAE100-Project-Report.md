# BENNETT UNIVERSITY
**School of Computer Science Engineering and Technology**  
**Course:** Computational Thinking and Programming (`2026CSAE100`)  
**Academic Year:** 2026–27  

---

## PYTHON PROJECT REPORT

### Project Title
**Studyflow — Constraint-Verified Exam Study Planner**

| Field | Details |
| :--- | :--- |
| **Team Name** | **ROGUE** |
| **Program / Year** | B.Tech CSE (1st Year) |
| **Student Name (Group Leader)** | Nivaan Singh |
| **Enrollment Number** | `S26CSEU3459` |
| **Team Member 2** | Moh Sameer Pasha (`S26CSEU3466`) |
| **Team Member 3** | Harpreet Kaur (`S26CSEU3447`) |
| **Team Member 4** | Mouli Nandan (`S26CSEU3463`) |
| **Team Member 5** | Shatakshi Raj (`S26CSEU3468`) |
| **GitHub Repository** | `https://github.com/NivaanSingh29/studyflow` |

---

## 1. Problem Statement
- **What is the problem?**  
  Students preparing for multiple semester exams (such as *Calculus*, *Computational Thinking and Programming*, *Web Development*, and *Digital Design*) struggle to convert their remaining days and daily free hours into a realistic, conflict-free study timetable. Manual timetables frequently violate daily time limits, ignore exam-priority deadlines, or schedule revision on the exam day itself.
- **Who faces this problem?**  
  First-year and undergraduate college students managing overlapping exam timelines alongside uneven weekday and weekend availability.
- **Why is it useful to solve this problem?**  
  A deterministic Python planner removes scheduling guesswork, guarantees zero exam-day cramming, respects exact daily capacity limits, exports clean timetables as CSV files, and honestly reports unallocated hours (*shortfalls*) whenever total study demand exceeds available time.

---

## 2. Project Objectives
1. To accept structured student inputs (start date, subjects, exam dates, target study hours, priority levels, and Monday–Sunday availability) and validate every constraint reliably.
2. To implement an **Earliest-Deadline-First (EDF)** priority scheduling algorithm in Python using exact integer quarter-hour (`15-minute`) arithmetic so rounding errors never accumulate.
3. To verify every generated schedule against **6 strict mathematical checks** (session format, complete unique date range, daily capacity limit, no exam-day study, known subjects only, and target hour caps) and compute exact shortfall hours when targets cannot fit.
4. To provide RFC-4180 **CSV export** with formula-injection protection, lightweight user authentication (`backend/auth.py`), and an automated Python test suite (`unittest`) covering normal, boundary, and invalid cases.
5. To serve the application via Python's standard-library HTTP server (`app.py` / `backend/server.py`) with a responsive web interface (`code/`).

---

## 3. Main Features / Modules
| S. No. | Module / Feature | Description |
| :---: | :--- | :--- |
| 1 | **Input Validator** (`validate_input` in `backend/planner.py`) | Validates ISO calendar dates (`YYYY-MM-DD`), strict start-before-exam ordering, 120-day scope, unique subject IDs/names, 0.25-hour increments, and priorities (`low`, `medium`, `high`). |
| 2 | **EDF Study Scheduler** (`generate_plan` in `backend/planner.py`) | Allocates 15-minute study blocks across days prior to each exam using earliest deadline, priority weights (`high: 3, medium: 2, low: 1`), and remaining target hours. |
| 3 | **6-Rule Constraint Verifier** (`check_plan` in `backend/planner.py`) | Independently audits schedules against 6 mathematical rules and computes per-subject `scheduled` vs. `remaining` shortfall hours. |
| 4 | **CSV Export & HTTP Server** (`export_csv`, `backend/server.py`, `backend/auth.py`) | Exports checked plans to CSV with spreadsheet formula sanitization (`=`, `+`, `-`, `@`), provides `/api/plan`, `/api/check`, `/api/export`, `/api/evaluation`, and manages user registration/login. |
| 5 | **Web Interface & Automated Evaluator** (`code/`, `backend/evaluate.py`, `tests/`) | Displays day-by-day and subject-wise views, 1st-year subject presets, Team & Creators directory, evaluation dashboard, and 59 automated `unittest` checks. |

---

## 4. Algorithm / Flowchart / Program Design

### Algorithm / Pseudocode (`generate_plan`)
```text
Start
1. Receive input dict: startDate, availability[0..6], subjects[].
2. Run validate_input(data). If any error is found, return {ok: False, errors} and Stop.
3. Convert each subject's target hours into integer quarter-hours:
   remaining[id] = int(subject["hours"] * 4).
4. Generate continuous list of ISO dates from startDate up to max(examDate) - 1 day.
5. For each day in the planning horizon:
   a. Compute daily capacity quarters = int(availability[day.weekday()] * 4).
   b. Initialize empty allocations = {}.
   c. Repeat quarters times:
      i.   Filter candidate subjects where examDate > day AND remaining[id] > 0.
      ii.  If no candidates exist, break inner loop.
      iii. Select minimum candidate using tuple key:
           (examDate, allocations[id] / weight[priority], -remaining[id], id).
      iv.  Increment allocations[id] by 1 and decrement remaining[id] by 1.
   d. Convert each subject's allocated quarters into a session entry with a phase task label.
6. Run check_plan(data, plan) to verify all 6 checks and compute subject coverage/shortfalls.
7. Return {ok: True, plan, validation}.
Stop
```

### Flowchart / Architecture Design
```text
[Student Inputs: Start Date, Subjects, Exam Dates, Hours, Priorities, Mon–Sun Availability]
                                           |
                                           v
                        [validate_input() — Calendar & Range Checks]
                                    /              \
                            Invalid                 Valid
                              /                       \
                             v                         v
             [Return Error Messages]     [generate_plan() — 15-min EDF Loop]
                                                       |
                                                       v
                                         [check_plan() — 6 Constraint Checks]
                                                       |
                                                       v
                                  [Web Timetable / Shortfall Report / export_csv()]
```

---

## 5. Python Concepts Used
| Python Concept | Where / How It Is Used |
| :--- | :--- |
| **Variables and Data Types** | `int` quarter-hours (`int(s["hours"] * 4)`), `float` display hours (`quarters / 4`), `str` ISO dates and task strings, `bool` validation flags (`backend/planner.py`). |
| **Conditional Statements** | Input boundary checks (`if days < 1`, `if value >= examDate`, `if day_quarters > available * 4`), task phase branching (`_session_task`), and HTTP route dispatch (`backend/server.py`). |
| **Loops** | `for day in plan_dates(data)`, `for _ in range(int(available_hours(...) * 4))`, iterating over subjects, sessions, and evaluation test scenarios (`backend/evaluate.py`). |
| **Lists / Tuples / Sets / Dictionaries** | `list` (`days`, `sessions`, `errors`, `availability[0..6]`); `tuple` (EDF sort key `(s["examDate"], ...)` & 6-check label pairs); `set` (`ids`, `names`, `expected`, `seen` dates); `dict` (`totals`, `remaining`, `subjects`, `weights`, `allocations`, `flags`, `users`). |
| **Functions** | Modular separation across `parse_date`, `valid_hours`, `validate_input`, `plan_dates`, `generate_plan`, `check_plan`, `export_csv` (`backend/planner.py`), plus `register_user`/`login_user` (`backend/auth.py`). |
| **File Handling** | Reading prompt templates (`prompts/`) and JSON test scenarios (`test-data/cases.json`), writing evaluation output (`test-data/local-results.json`), storing auth accounts (`backend/users.json`), and writing CSV streams (`io.StringIO` + `csv.writer`). |
| **Exception Handling** | Handling `ValueError`, `OSError`, `OverflowError`, `UnicodeDecodeError`, `RecursionError`, `json.JSONDecodeError`, and `urllib.error.HTTPError` cleanly without crashing. |
| **Libraries Used, if any** | Python Standard Library only (zero third-party packages): `csv`, `datetime`, `io`, `json`, `math`, `re`, `http.server`, `pathlib`, `hashlib`, `secrets`, `argparse`, `urllib`, `unittest`. |

---

## 6. Computational Feature & Sample Input / Output

### Computational Feature Explanation
Studyflow's core computational feature is **Earliest-Deadline-First (EDF) Priority Scheduling with Quarter-Hour Clamping and Shortfall Accounting**:
1. **Exact Integer Quarter-Hours:** Converting hours into integer 15-minute units (`int(hours * 4)`) guarantees exact comparisons without binary floating-point drift.
2. **Urgency + Priority Selection:** For each 15-minute slot on `day`, only subjects with `examDate > day` and `remaining > 0` are considered. Ties between exams are balanced by `allocations[id] / weight[priority]` (`high=3`, `medium=2`, `low=1`).
3. **6-Rule Mathematical Audit:** `check_plan()` verifies: (1) Valid session format, (2) Complete, unique dates, (3) Within daily availability, (4) Study strictly before exam dates, (5) Known subjects only, and (6) Within study-hour targets. When target demand exceeds available capacity, `complete` is marked `False` and exact `remaining` shortfall hours are surfaced rather than inventing impossible study slots.

### Sample Input & Output (1st-Year Subjects Scenario)
- **Sample Input:**
  - `startDate`: `"2026-11-30"`, `availability` (Mon–Sun): `[2.5, 3, 2.5, 3, 2.5, 4.5, 4]` (22 hrs/week)
  - Subjects: `Calculus` (7h, Exam `2026-12-05`, High), `Computational Thinking and Programming` (8.5h, Exam `2026-12-08`, High), `Web Development` (6.5h, Exam `2026-12-11`, Medium), `Digital Design` (6h, Exam `2026-12-14`, Medium)
- **Sample Output:**
  - `ok: true`, `scheduledHours: 28.0`, `checks: 6 / 6 passed`, `complete: true` (0h shortfall across 14 days, `2026-11-30` to `2026-12-13`; zero sessions scheduled on any exam date).
  - **Sample CSV Export Rows:**
    ```csv
    "Date","Subject","Hours","Task"
    "2026-11-30","Calculus","2.5","Active recall drills & targeted problem solving"
    "2026-12-01","Calculus","3","Reinforce weak areas & mixed practice sets"
    "2026-12-02","Calculus","1.5","Reinforce weak areas & mixed practice sets"
    "2026-12-02","Computational Thinking and Programming","1","Build core foundations & outline key concepts"
    ```

---

## 7. Important Outputs / Screenshots
- **Screenshot 1 (`docs/report-1styear-planner.png`):** Main Study Planner workspace with the 1st-year subjects preset (`Calculus`, `Computational Thinking and Programming`, `Web Development`, `Digital Design`), live 28-hour timetable, and day-by-day study tasks.
- **Screenshot 2 (`docs/report-evaluation-tests.png`):** Local Planner Test Suite (`#evaluation`) showing all 16 automated Normal and Edge test scenarios passing `6/6` checks.
- **Screenshot 3 (`docs/report-team-creators.png`):** Dedicated Team & Creators workspace (`#team`) displaying all 5 team members with Enrollment IDs, LinkedIn, and GitHub links.

---

## 8. Testing (`test-data/cases.json`, `test-data/local-results.json`, `tests/`)
| Test | Input | Expected Output | Actual Output | Result |
| :---: | :--- | :--- | :--- | :---: |
| **1 (Normal — T01)** | Start `2026-11-23`; Availability `[3,3,2,3,2,4,3]`; Math (8h, `11-27`, high), Physics (7h, `12-01`, med), CS (6h, `12-04`, med) | All 21h scheduled before exams; no limit exceeded | `21h scheduled; 6/6 checks; all targets covered` | **Pass** |
| **2 (Boundary — T07)** | Start `2026-11-23`; Availability `[1,1,1,1,1,1,1]`; Math (10h, exam `2026-11-24`) | 1h scheduled; 9h shortfall, no exam-day study | `1h scheduled; 6/6 checks; Mathematics: 9h short` | **Pass** |
| **3 (Boundary — T08)** | Start `2026-11-23`; Availability `[0,0,0,0,0,3,3]` (weekends only); Math (5h, exam `2026-11-30`) | All 5h scheduled on Saturday & Sunday | `5h scheduled; 6/6 checks; all targets covered` | **Pass** |
| **4 (Boundary — T10)** | Start `2026-12-30`; Math (4h, exam `2027-01-03`) across year boundary | All 4h allocated cleanly across Dec–Jan boundary | `4h scheduled; 6/6 checks; all targets covered` | **Pass** |
| **5 (Invalid — T11)** | Start `2026-11-23`; Math exam date set equal to start date (`2026-11-23`) | Reject invalid exam date | `Mathematics: the exam must be after the start date.` (`ok: False`) | **Pass** |
| **6 (Invalid — T12/T14)** | Negative availability `-1` (T12) / nonexistent calendar date `2026-02-30` (T14) | Reject negative availability / nonexistent date | `Daily availability must be 0–12 hours...` / `Choose a valid exam date for Mathematics.` | **Pass** |

Full verification: **59/59 Python `unittest` tests** (`tests/test_planner.py`, `tests/test_server.py`, `tests/test_auth.py`, `tests/test_ai_client.py`, `tests/test_frontend_ui.py`, `tests/test_app_entry.py`) and **16/16 scenario tests** pass.

---

## 9. Team Member Contributions
| Student Name | Enrollment No. | Contribution |
| :--- | :--- | :--- |
| **Nivaan Singh** | `S26CSEU3459` | Group leadership, problem formulation, EDF scheduling logic (`backend/planner.py`), deployment setup (`app.py`, `render.yaml`), and Team module |
| **Moh Sameer Pasha** | `S26CSEU3466` | Input validation & 6-rule constraint checking (`validate_input`, `check_plan`), boundary & invalid scenario design (`test-data/cases.json`, `tests/test_planner.py`) |
| **Harpreet Kaur** | `S26CSEU3447` | HTTP API server (`backend/server.py`), authentication module (`backend/auth.py`), and API/endpoint unit tests (`tests/test_server.py`, `tests/test_auth.py`) |
| **Mouli Nandan** | `S26CSEU3463` | Formula-safe CSV export (`export_csv`), evaluation runner (`backend/evaluate.py`), and frontend schedule/coverage rendering (`code/app.mjs`) |
| **Shatakshi Raj** | `S26CSEU3468` | Responsive interface & light/dark styling (`code/index.html`, `code/styles.css`), 1st-year preset integration, documentation, and test verification |

---

## 10. Challenges Faced and Learning
- **Challenges Faced:**
  1. *Floating-point comparison drift & invalid calendar inputs:* Fractional study hours (e.g., `0.25h`) and invalid dates (`2026-02-30`, year rollovers) caused edge-case bugs if handled with raw floats or string arithmetic. Solved by converting durations to integer quarter-hours (`int(hours * 4)`) and validating dates via `datetime.date.fromisoformat()`.
  2. *Deployment port binding & CSV formula safety:* Local runs bind `127.0.0.1`, whereas cloud services like Render require `0.0.0.0:$PORT`; meanwhile, subject names starting with `=`, `+`, `-`, or `@` can trigger spreadsheet formula injection. Solved by environment-aware host defaults in `app.py` and prefixing formula characters in `export_csv()`.
- **Learning:** Practical experience designing deterministic algorithms, separating scheduling from independent verification, writing automated unit tests (`unittest`), and organizing collaborative Python codebases with Git and GitHub.

---

## 11. Conclusion and Future Improvements
- **Conclusion:** Studyflow provides a reliable, zero-dependency Python solution that transforms student exam deadlines and weekly free hours into conflict-free, constraint-verified study plans with CSV export and honest shortfall detection.
- **Future Improvements:** Adding per-date availability exceptions (for holidays or events), exact clock-time daily slots, and persistent database storage (SQLite/PostgreSQL) for multi-device user accounts.

---

## 12. References / Acknowledgements
1. Python 3.12 Standard Library Documentation (`datetime`, `csv`, `http.server`, `json`, `unittest`) — `https://docs.python.org/3/`
2. Bennett University `2026CSAE100` Python Collaborative Project Guidelines & Prescribed Project Report Format.
3. AI Coding Assistants (acknowledged per course guidelines) consulted for UI refinement, deployment configuration, and automated test structuring; all logic, outputs, and test results were reviewed and verified by the group.

**Declaration:** *We confirm that we understand the submitted project and have acknowledged the external resources used during development.*
