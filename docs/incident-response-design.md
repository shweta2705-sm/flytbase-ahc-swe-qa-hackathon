\# FlytBase Incident Response \& Product Testing Design



\## 1. Product Architecture

The Live Incident Response module is served by the existing backend and UI. It supports incident creation, token-based joining, participant management, leaving and ending incidents, and a timeline of operational events. Retained simulator telemetry provides freshness information. The current prototype uses in-memory state; persistence and push-based updates are future work.



\## 2. Simplifications

\- Reuses existing backend and socket infrastructure.

\- Keeps incident state in memory.

\- Uses invite tokens and owner authorization.

\- Provides lightweight HTML UI.

\- Durable storage and realtime broadcasts are future work.



\## 3. User-Perspective Testing Architecture

The proposed agent discovers workflows, establishes scenario state, performs user actions, observes UI/API/telemetry, compares outcomes with behavioral oracles, and records reproducible findings. Direct API probes supplement UI testing for authorization and boundary cases. Browser automation is a planned extension, not yet implemented.



\## 4. Test Categories

\- Smoke tests: application and pages load.

\- Workflow: create, join, participate, leave, end.

\- Authorization: invalid token and non-owner actions.

\- State consistency: closed incidents cannot be joined.

\- Telemetry: freshness reflects retained timestamps.

\- UI usability: feedback, labels, navigation, empty states.

\- Resilience: malformed input and repeated actions.



\## 5. Fault Injection

Candidate faults include incorrect authorization, stale telemetry, participant count mismatch, missing timeline events, and joining closed incidents. Faults should be isolated to test configurations. Current adversarial tests cover invalid-token access, non-owner closure, owner closure, and joining a closed incident. A general fault-injection framework is not implemented.



\## 6. Evidence and Oracles

Each finding should record scenario, preconditions, exact steps, expected and observed behavior, API result or visible state, timestamp, logs, screenshot/recording, severity, and reproducibility. Assertions should focus on observable behavior and documented invariants.



\## 7. Cost and Flakiness

Use deterministic backend tests for fast regression and browser automation for end-to-end journeys. Isolate scenarios, reset state, avoid fixed sleeps, wait for observable conditions, and capture logs on failure. Run smoke tests per change and broader exploration periodically. Browser automation and screenshot evidence remain future extensions.



\## 8. Validation

\- Backend tests: 14 passed.

\- Workspace typechecking: passed for backend, simulator, frontend, and protocol.

\- Manual walkthrough: incident creation, joining, timeline entry, and refresh verification.

\- These results do not imply full browser-agent coverage.



\## 9. Next Steps

\- Add persistent storage and realtime updates.

\- Implement browser-based scenarios and screenshot capture.

\- Add isolated fault toggles and mutation scenarios.

\- Generate structured findings and reports.

\- Expand multi-user and telemetry edge-case coverage.

