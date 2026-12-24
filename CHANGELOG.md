# Changelog

## 0.1.15

- Add a Home Assistant sidebar (hamburger) button to the standalone player panel, in both Lens and LCD views. It sits outside the camera card and opens the native sidebar on mobile and desktop.
- Dashboard cards remain unchanged; they use the dashboard's own navigation.

## 0.1.14

- Retry temporarily incomplete Mini timelapses every 1.5 seconds, for up to 45 seconds. Both camera views show an update message and allow cancellation.
- Validate complete MP4 snapshots up to 64 MiB before playback; larger files and other video formats retain streaming. No Allsky server changes required.
- Show the installed player build in both Player settings dialogs.

## 0.1.13

- Resolve literal `YYYYMMDD` in configured archive paths to the newest available dated file, including yesterday or older files when today is not yet available.
- Pin a selected dated timelapse for consistent byte-range playback and seeking. Existing fixed paths and INDI latest endpoints are unchanged.
- Document the date template in the English and German setup dialogs.

## 0.1.12

- Moved Play/Stop into a recessed seat at the lower right of the LCD camera grip, keeping the touch target at least 44 px.

## 0.1.11

- Added adjustable compass rotation with independent north/south and east/west swaps. The preview ring follows image-circle calibration; the source image is not rotated or mirrored.

## 0.1.10

- Enlarged the LCD seek bar touch target at the starting edge and separated touch handling from the native range control. The visible rail and card dimensions stay the same.

## 0.1.9

- Made the LCD seek handle track pointer and touch drags directly in every timelapse mode.
- Matched the rear shutter colors to the lens view: green for Mini, red for Day, blue for Night.

## 0.1.8

- Unified the header subtitle and kept the small LCD status label readable.
- Moved the seek bar onto the lower LCD bezel without covering any image pixels. The card keeps the same height when playback starts or stops.
- Enlarged Play/Stop and its touch target; the rear LIVE LED now pulses in live mode and turns off during timelapse playback.

## 0.1.7

- Added the rear LCD, a full-frame alternative for rectangular camera output.
- Added a per-card view selector, automatic aspect-ratio fitting and an optional default LCD zoom.
- Added a non-overlapping seek bar and companion-app haptics in the rear view.
- Kept the fisheye view as the default for existing cards and retained the same media configuration.

## 0.1.6

- Kept the player title and subtitle above the camera on small screens.
- Made the settings and full-frame dialogs fit the screen and scroll when needed. On touchscreens, drag the center handle to adjust the image circle or swipe elsewhere to scroll.
- Added a setting to hide compass labels without changing the lens ring or media.

## 0.1.5

- Matched the display and Play/Stop control to the Wetterblick camera design, including an amber loading indicator.
- Added a player setting to swap east and west labels without mirroring the image or video.

## 0.1.4

- Added the Allsky Player integration icon for Home Assistant, including a high-resolution variant.

## 0.1.3

- Fixed a browser error that left the Home Assistant sidebar panel and dashboard card blank when opened.

## 0.1.2

- Repository layout and installation metadata for Home Assistant Marketplace (HACS-compatible).
- Documented Home Assistant setup and automatic Home Assistant sidebar panel.
- Optional dashboard card, using the same media configuration.
- Live image, optional Mini/Day/Night/24h clips, star trails and keogram; mode selection and circular seeking.
- Automatic image-circle detection, manual crop size and separate X/Y pixel offsets per source.
- English default, optional German and companion-app haptics.
- Presets and same-origin media redirects for Allsky and INDI-AllSky.
