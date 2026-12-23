# Test results — 0.1.13 candidate
- Verified base against public v0.1.12 Git tree (29 packaged files matched; .gitignore not in the original ZIP).
- Seven automated tests against a local aiohttp upstream and the actual media proxy and WebSocket signing handler with HA API doubles: latest date, independent images, stable and INDI endpoints, full 15-day search bound, auth/server/media error behavior and same-origin safety, invalid dates, year rollover, and byte-range playback pinned to the original archive even when a newer file appears.
- Six assertions against the actual JavaScript signed-URL method: fixed paths, dated paths, and rejection of unexpected URL origins and paths.
- Python and JavaScript syntax checked. These tests use an isolated HTTP upstream and HA API doubles. No separate live HA installation or physical-device smoke test was performed for 0.1.13.
