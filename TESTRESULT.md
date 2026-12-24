# Test results — 0.1.13 candidate
- Verified base against public v0.1.12 Git tree (29 packaged files matched; .gitignore not in the original ZIP).
- Seven automated tests against a local aiohttp upstream and the actual media proxy and WebSocket signing handler with HA API doubles: latest date, independent images, stable and INDI endpoints, full 15-day search bound, auth/server/media error behavior and same-origin safety, invalid dates, year rollover, and byte-range playback pinned to the original archive even when a newer file appears.
- Six assertions against the actual JavaScript signed-URL method: fixed paths, dated paths, and rejection of unexpected URL origins and paths.
- Python and JavaScript syntax checked. These tests use an isolated HTTP upstream and HA API doubles. No separate live HA installation or physical-device smoke test was performed for 0.1.13.

## 0.1.14 (feature test build 0.1.13+20261223.1)

- Re-ran all seven archive-path HTTP tests successfully; JavaScript syntax checked.
- MP4 completeness and bounded retry tests passed using generated MP4 media, including rejection of a truncated file.
- Isolated Chromium browser verification: Lens (German) and LCD (English) displayed the software build and update message, then played automatically after a simulated 6.5-second partial MP4 interval. Cancellation returned both views to idle and cleared the message. Day timelapse streaming worked in both views.
- Actual Home Assistant and physical iPhone were not updated or tested for this feature test build. No changes were made to the Allsky source or server.

- Release v0.1.14 version fields and module cache keys were updated; Python and JavaScript syntax checked again. Both Lens and LCD were retested in Chromium with the final version label and automatic playback after the simulated partial MP4 interval.


## 0.1.15

- The menu patch was tested on a running Home Assistant installation (local 0.1.13 build): at 393 px both Lens and LCD opened the real sidebar, and navigation to another panel worked after Core restart.
- Final 0.1.15 candidate: Python syntax and manifest validation, JavaScript syntax, MP4 completeness and bounded retry passed. In an isolated browser, both camera views opened and closed the simulated sidebar, displayed 0.1.15, and recovered from a 6.5-second partial Mini MP4. Both standalone dashboard cards had no duplicate navigation button. The full automated browser suite and physical Android/iPhone app tests were not run for 0.1.15.
