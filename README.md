# Allsky Player for Home Assistant

A standalone, camera-shaped Allsky viewer. Live image in the lens, clips behind the iris, and a circular control to scrub them. Click the lens for the full frame, star trails, and the keogram. No weather station, dashboard YAML, or companion integration is required.

## Install with Home Assistant Marketplace

[Open Allsky Player in your Marketplace](https://my.home-assistant.io/redirect/marketplace_repository/?owner=ThomasFruth-png&repository=Allsky-Player&category=integration)

1. Once this repository is public, go to **Settings → Marketplace → Add from link** and enter `ThomasFruth-png/Allsky-Player`, or use the link above. If asked, connect your GitHub account to Marketplace.
2. Open **Allsky Player** and select **Install**. Continue to the setup flow. If you close it, reopen it under **Settings → Devices & services → Add integration → Allsky Player**.
3. Enter your Allsky server address and media sources. The **Allsky Player** entry appears in the sidebar automatically after setup succeeds. Open it and use the gear to fit the image circle if needed.

A first Marketplace installation uses the config flow and is designed to load without a manual restart. Follow Home Assistant if it prompts for one (for example after an update). No separate dashboard, JavaScript resource, or YAML is needed. If Marketplace says a restart is required after an update, restart Home Assistant before using new settings.

For a **manual test installation**, copy **custom_components/allsky_player** from this repository into **custom_components** in your Home Assistant configuration directory. Restart Home Assistant, then add the integration under **Settings → Devices & services**.

If you intentionally hid the panel in your Home Assistant sidebar, unhide it there. Adding the optional dashboard card is never required to see the player.

[Home Assistant Marketplace documentation](https://www.home-assistant.io/integrations/marketplace/)

## Camera and media setup

- Enter the base address for an Allsky server that **Home Assistant** can reach. Enter HTTP Basic credentials only if your installation uses them.
- Choose **Allsky**, **INDI-AllSky**, or **Manual**. The integration suggests supported preset paths that actually answer. You can override every field.
- **Live image** is required. **Mini, day, night, 24-hour video, star trails and keogram** are optional. Missing media stays out of the corresponding mode or menu. Source testing runs from Home Assistant.
- Enter URLs or paths that serve **media files**, not gallery pages. Media and any redirects must stay on the configured origin: same protocol, host, and port. Upstream video URLs need byte-range support for reliable seeking.
- To edit sources, language or haptics later, open Home Assistant's integration menu and choose **Reconfigure**.

### Example media paths

| Source | AllskyTeam | INDI-AllSky |
| --- | --- | --- |
| Live image | `/current/image.jpg` | `/indi-allsky/latestimage` |
| Mini | `/current/mini-timelapse.mp4`, if enabled | Separately published mini clip, if available |
| Day and night | Your separately published day/night MP4 paths | `/indi-allsky/latesttimelapse?night=0` and `/indi-allsky/latesttimelapse?night=1` |
| 24-hour clip | The combined clip path, if produced | The combined clip path, if produced |
| Star trails | Your latest star-trails image URL | `/indi-allsky/lateststartrail` |
| Keogram | Your latest keogram image URL | `/indi-allsky/latestkeogram?night=1` |

See the [INDI-AllSky redirect documentation](https://github.com/aaronwmorris/indi-allsky/wiki/Redirect-Views). The player does not capture images, generate timelapses or modify source files.

### Fit the lens

The gear opens automatic circle detection with a preview. Adjust by dragging, entering pixel offsets (**X** right, **Y** down; **0, 0** = center), or changing circle size. You can save a different fit per source. For uncropped viewing use the menu inside the lens. Calibration is optional; the uncalibrated view shows the whole frame.

### Compass labels

Open the gear and select **Swap east and west** to reverse the two labels on the lens ring. Turn off **Show compass directions** to hide the letters while keeping the ring and its playback controls. Neither setting mirrors the image or video.

### Time, haptics and remote access

The clip date and per-frame capture time are shown when the video has compatible capture metadata; otherwise the display shows playback time. Haptics require a supported Home Assistant companion client and are optional. The player starts in English; German is selectable.

Media is served through your existing authenticated Home Assistant instance. The camera itself does not need to be exposed publicly to use an existing Home Assistant remote-access connection, such as Home Assistant Cloud. Keep the camera and its credentials private.

### Optional dashboard card

Use **Manual card** with `type: custom:allsky-player-card` if you want to embed a second instance. No extra resource URL is required. Both the card and the sidebar share your configured media and calibration.

## Release status

See [CHANGELOG](CHANGELOG.md). Report bugs with versions, camera software and a redacted log. Do not include passwords, signed media links, or private network details.
