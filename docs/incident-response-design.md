\# FlytBase Incident Response \& Product Testing Design



\## 1. Product Architecture



The Live Incident Response module is integrated with the existing backend and UI. It supports incident creation, token-based joining, participant management, leaving and ending incidents, and a timeline of operational events.



Socket.IO provides real-time incident updates to connected participants through incident-specific rooms. Retained simulator telemetry is used to display drone-related information and telemetry freshness.



The current prototype stores incident data in memory. Data is not persisted across backend restarts.



\## 2. Simplifications and Scope



\- Reuses the existing backend and Socket.IO infrastructure.

\- Keeps incident state in memory.

\- Uses invite tokens for participant access.

\- Provides lightweight browser-based HTML UI.

\- Supports real-time incident snapshot and timeline updates.

\- Uses retained simulator telemetry for basic drone status and freshness information.

\- Does not yet provide persistent storage, full multi-agency identity management, integrated group chat, map annotations, participant live-location sharing, or embedded live video in the incident interface.



\## 3. User-Perspective Testing Architecture



The proposed testing agent discovers workflows, establishes scenario state, performs user actions, observes UI/API/telemetry, compares outcomes with behavioral oracles, and records reproducible findings.



Direct API probes supplement UI testing for authorization and boundary cases. Manual multi-user browser testing is used to verify incident collaboration and real-time updates.



Automated browser-agent workflows and screenshot-based evidence collection are planned extensions, not yet implemented.



\## 4. Test Categories



\- Smoke tests: application and pages load.

\- Workflow: create, join, participate, leave, and end incidents.

\- Authorization: invalid token and non-owner actions.

\- State consistency: closed incidents cannot be joined.

\- Real-time collaboration: incident updates are broadcast to connected participants.

\- Telemetry: freshness reflects retained timestamps.

\- UI usability: feedback, labels, navigation, and empty states.

\- Resilience: malformed input and repeated actions.



\## 5. Fault Injection



Candidate faults include incorrect authorization, stale telemetry, participant count mismatch, missing timeline events, and joining closed incidents.



Faults should be isolated to test configurations. Current adversarial tests cover invalid-token access, non-owner closure, owner closure, and joining a closed incident.



A general fault-injection framework is not implemented.



\## 6. Evidence and Oracles



Each finding should record the scenario, preconditions, exact steps, expected and observed behavior, API result or visible state, timestamp, logs, screenshot or recording, severity, and reproducibility.



Assertions should focus on observable behavior and documented invariants. Real-time collaboration can be verified by joining the same incident from two browser sessions and checking whether timeline updates appear in both sessions.



\## 7. Cost and Flakiness



Use deterministic backend tests for fast regression and browser-based testing for end-to-end journeys.



Isolate scenarios, reset state, avoid fixed sleeps, wait for observable conditions, and capture logs on failure. Run smoke tests per change and broader exploration periodically.



Automated browser testing and screenshot evidence collection remain future extensions.



\## 8. Validation



\- Backend tests: 14 passed.

\- Workspace typechecking: passed for backend, simulator, frontend, and protocol.

\- Full workspace test suite: 41 tests passed.

\- Manual walkthrough: incident creation, joining, timeline entry, and refresh verification.

\- Socket.IO real-time update support is implemented.

\- These results do not imply full browser-agent coverage or complete implementation of every product requirement.



\## 9. Next Steps



\- Add persistent storage for incident records and history.

\- Improve participant identity and owner authorization.

\- Add participant live-location sharing.

\- Integrate shared maps, annotations, and communication features.

\- Improve drone video and telemetry integration.

\- Implement automated browser-based scenarios and screenshot capture.

\- Add isolated fault toggles and mutation scenarios.

\- Generate structured findings and reports.

\- Expand multi-user and telemetry edge-case coverage.

