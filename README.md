# Allsky Player for Home Assistant

A standalone, camera-shaped Allsky viewer. Live image in the lens, clips behind the iris, and a circular control to scrub them. Click the lens for the full frame, star trails, and the keogram. Switch to the rear LCD for rectangular feeds and uncropped timelapses. No weather station, dashboard YAML, or companion integration is required.

The standalone sidebar panel includes a hamburger button in the upper-left corner to open Home Assistant's native navigation. It is separate from the camera card, and dashboard cards use the existing dashboard navigation.

## Install with Home Assistant Marketplace

[Open Allsky Player in your Marketplace](https://my.home-assistant.io/redirect/marketplace_repository/?owner=ThomasFruth-png&repository=Allsky-Player&category=integration)

1. Go to **Settings → Marketplace → Add from link** and enter `ThomasFruth-png/Allsky-Player`, or use the link above. If asked, connect your GitHub account to Marketplace.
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
| Day and night | Optional: enter your own separate Day and Night MP4 URLs; otherwise leave blank | `/indi-allsky/latesttimelapse?night=0` and `/indi-allsky/latesttimelapse?night=1` |
| 24-hour clip | `/allsky/videos/allsky-YYYYMMDD.mp4` | The combined clip path, if produced |
| Star trails | `/allsky/startrails/startrails-YYYYMMDD.jpg` | `/indi-allsky/lateststartrail` |
| Keogram | `/allsky/keograms/keogram-YYYYMMDD.jpg` | `/indi-allsky/latestkeogram?night=1` |

**AllskyTeam:** For a typical local Pi installation, enter the server origin (for example `http://allsky.local`) as the Allsky address. The Allsky preset only suggests the live image and Mini when those URLs respond. Enter archive paths manually and leave `YYYYMMDD` exactly as shown in the table. The player searches today and the previous 14 days (in Home Assistant’s configured timezone), newest first, independently for each source. If today’s archive does not exist yet, it uses the most recent available file. It checks again whenever you open an archive or start a clip; a selected clip keeps its date during playback and seeking. Use the actual extension served (`.jpg` or `.png` for images). A concrete date such as `20261219` stays fixed. Existing stable Latest URLs and INDI-AllSky endpoints continue to work unchanged. The setup test requires at least one existing file for each entered archive template. No cron job, symlink or change to the Allsky server is required.

Use the **24-hour timelapse** field for the regular AllskyTeam archive MP4; leave **Day** and **Night** blank unless your setup publishes distinct clips. If a path differs on your setup, open the media on the Allsky Website and copy the direct image or video URL, not the gallery page. See the [AllskyTeam website setup guide](https://allskyteam.github.io/allsky/allsky_guide/settings/website.html) and [AllskyTeam timelapse guide](https://allskyteam.github.io/allsky/allsky_guide/howtos/timelapse.html).

See the [INDI-AllSky redirect documentation](https://github.com/aaronwmorris/indi-allsky/wiki/Redirect-Views). The player does not capture images, generate timelapses or modify source files.

### Fit the lens

The gear opens automatic circle detection with a preview. Adjust by dragging, entering pixel offsets (**X** right, **Y** down; **0, 0** = center), or changing circle size. You can save a different fit per source. For uncropped viewing use the menu inside the lens. Calibration is optional; the uncalibrated view shows the whole frame.

### Compass labels

Open the gear and select **Swap east and west** to reverse the two labels on the lens ring. Turn off **Show compass directions** to hide the letters while keeping the ring and its playback controls. Neither setting mirrors the image or video.

### Time, haptics and remote access

The clip date and per-frame capture time are shown when the video has compatible capture metadata; otherwise the display shows playback time. Haptics are optional, require a supported Home Assistant companion client, and work in both views. The rear view has feedback for Play/Stop, mode changes, and touching, holding, or using the keyboard on the seek bar. The player starts in English; German is selectable.

Media is served through your existing authenticated Home Assistant instance. The camera itself does not need to be exposed publicly to use an existing Home Assistant remote-access connection, such as Home Assistant Cloud. Keep the camera and its credentials private.

### Optional dashboard card

In **Edit dashboard → Add card**, choose **Allsky Player**. Edit the card and choose **View → Lens (Fisheye)** or **LCD (Full frame)**. One card shows only the chosen view. Add the card twice if you want both views side by side. The sidebar player also offers a view switch; that choice is local to the browser. Both use the same camera setup, without another integration or resource URL.

Existing cards still default to the lens. To configure manually:

```yaml
type: custom:allsky-player-card
view: lcd
lcd_zoom: 100
```

The rear housing keeps its proportions. The LCD reads the aspect ratio from each live image or timelapse. **100%** shows the full frame, smaller values shrink it, and larger values crop the edges without stretching. Adjust the starting size per card, or use the rear gear for a temporary adjustment. The seek bar appears along the lower edge of the LCD frame during playback, outside the picture. Tap the LCD to open the full-frame, star trails and keogram viewer.

In **Lens (Fisheye) → Player settings → Compass ring**, rotate the labels using the slider or a degree value. East/west and north/south can be swapped independently. The preview ring follows the fitted circle, and saving the compass does not rotate or mirror the image.

## Release status

See [CHANGELOG](CHANGELOG.md). Report bugs with versions, camera software and a redacted log. Do not include passwords, signed media links, or private network details.
