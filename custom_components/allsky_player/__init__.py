"""Home Assistant lifecycle for the standalone Allsky Player."""
from __future__ import annotations

from datetime import timedelta
from math import isfinite
from pathlib import Path
from typing import Any

import voluptuous as vol

from homeassistant.components import frontend, panel_custom, websocket_api
from homeassistant.components.http import StaticPathConfig
from homeassistant.components.http.auth import async_sign_path
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.typing import ConfigType
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from .const import DOMAIN, MEDIA_PATH, PANEL, PLAYER_MODULE, SOURCE_KEYS, STATIC_PATH, TITLE
from .media import AllskyMediaView, archive_template, current_entry, resolve_archive


async def async_setup(hass: HomeAssistant, _config: ConfigType) -> bool:
    """Register routes once; an unloaded entry serves no media."""
    await hass.http.async_register_static_paths(
        [StaticPathConfig(STATIC_PATH, str(Path(__file__).parent / "www"), False)]
    )
    hass.http.register_view(AllskyMediaView(hass))
    for handler in (ws_config, ws_sign_media, ws_save_calibration, ws_save_compass):
        websocket_api.async_register_command(hass, handler)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Register the sidebar panel and enable the independent dashboard card."""
    if current_entry(hass) is not None:
        return False
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL,
        webcomponent_name="allsky-player-panel",
        sidebar_title=TITLE,
        sidebar_icon="mdi:camera",
        module_url=PLAYER_MODULE,
    )
    frontend.add_extra_js_url(hass, PLAYER_MODULE)
    hass.data.setdefault(DOMAIN, {})["entry"] = entry
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Remove entry and the panel without leaving any active media proxies."""
    if (loaded := current_entry(hass)) is None or loaded.entry_id != entry.entry_id:
        return True
    hass.data[DOMAIN].pop("entry", None)
    frontend.async_remove_panel(hass, PANEL)
    frontend.remove_extra_js_url(hass, PLAYER_MODULE)
    return True


def _entry(hass: HomeAssistant, connection, msg: dict[str, Any]) -> ConfigEntry | None:
    if (entry := current_entry(hass)) is None:
        connection.send_error(msg["id"], "not_found", "Allsky Player is not configured")
    return entry


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/config"})
@callback
def ws_config(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Do not return the Allsky host, paths, or credentials to a browser."""
    if (entry := _entry(hass, connection, msg)) is None:
        return
    connection.send_result(
        msg["id"],
        {
            "sources": {key: bool(entry.data.get("sources", {}).get(key)) for key in SOURCE_KEYS},
            "language": entry.data.get("language", "en"),
            "haptics": entry.data.get("haptics", True),
            "swapEW": entry.data.get("swap_east_west", False),
            "swapNS": entry.data.get("swap_north_south", False),
            "compassAngle": entry.data.get("compass_angle", 0),
            "showCardinals": entry.data.get("show_cardinals", True),
            "calibration": entry.data.get("calibration", {}),
            "canConfigure": connection.user.is_admin,
        },
    )


@websocket_api.websocket_command(
    {vol.Required("type"): f"{DOMAIN}/sign_media", vol.Required("source"): vol.In(SOURCE_KEYS)}
)
@websocket_api.async_response
async def ws_sign_media(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Sign an exact configured source under the caller's HA refresh token."""
    if (entry := _entry(hass, connection, msg)) is None:
        return
    source = msg["source"]
    value = entry.data.get("sources", {}).get(source)
    if not value:
        connection.send_error(msg["id"], "not_found", "Allsky source is not configured")
        return
    if not connection.refresh_token_id:
        connection.send_error(msg["id"], "unauthorized", "Home Assistant authentication is required")
        return
    media_path = f"{MEDIA_PATH}/{source}"
    if archive_template(value):
        day, failure = await resolve_archive(
            async_get_clientsession(hass), entry.data, source, value,
        )
        if failure or day is None:
            connection.send_error(msg["id"], "not_found" if failure == "missing_media" else "media_error",
                                  "Allsky archive is unavailable")
            return
        if entry is not current_entry(hass) or entry.data.get("sources", {}).get(source) != value:
            connection.send_error(msg["id"], "not_found", "Allsky source changed")
            return
        # Pin the date for all Range requests belonging to this playback.
        media_path += f"/{day}"
    path = async_sign_path(
        hass, media_path, timedelta(hours=1),
        refresh_token_id=connection.refresh_token_id,
    )
    connection.send_result(msg["id"], {"path": path})


_CENTRE = vol.All(vol.Coerce(float), vol.Range(min=0.0, max=1.0))
_RADIUS = vol.All(vol.Coerce(float), vol.Range(min=0.01, max=2.0))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/save_calibration",
        vol.Required("source"): vol.In(SOURCE_KEYS),
        vol.Required("calibration"): vol.Any(None, vol.Schema(
            {vol.Required("x"): _CENTRE, vol.Required("y"): _CENTRE, vol.Required("r"): _RADIUS}
        )),
    }
)
@callback
def ws_save_calibration(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Persist only finite normalized calibration values for configured media."""
    if not connection.user.is_admin:
        connection.send_error(msg["id"], "unauthorized", "Only an administrator can save the fit")
        return
    if (entry := _entry(hass, connection, msg)) is None:
        return
    source = msg["source"]
    if not entry.data.get("sources", {}).get(source):
        connection.send_error(msg["id"], "not_found", "Allsky source is not configured")
        return
    if source in ("startrails", "keogram"):
        connection.send_error(msg["id"], "invalid_format", "This source uses its original frame")
        return
    if msg["calibration"] is None:
        fits = dict(entry.data.get("calibration", {}))
        fits.pop(source, None)
        hass.config_entries.async_update_entry(entry, data={**entry.data, "calibration": fits})
        connection.send_result(msg["id"], {"calibration": None})
        return
    calibration = {key: msg["calibration"][key] for key in ("x", "y", "r")}
    if not (0 <= calibration["x"] <= 1 and 0 <= calibration["y"] <= 1
            and 0.01 <= calibration["r"] <= 2):
        connection.send_error(msg["id"], "invalid_format", "Invalid fit values")
        return
    fits = {**entry.data.get("calibration", {}), source: calibration}
    hass.config_entries.async_update_entry(entry, data={**entry.data, "calibration": fits})
    connection.send_result(msg["id"], {"calibration": calibration})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/save_compass",
        vol.Optional("swap"): bool,
        vol.Optional("swapNS"): bool,
        vol.Optional("angle"): vol.All(vol.Coerce(float), vol.Range(min=0, max=359.9)),
        vol.Optional("visible"): bool,
    }
)
@callback
def ws_save_compass(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Persist compass orientation, without modifying the image or calibration."""
    if not connection.user.is_admin:
        connection.send_error(msg["id"], "unauthorized", "Only an administrator can save the compass")
        return
    if (entry := _entry(hass, connection, msg)) is None:
        return
    data = dict(entry.data)
    if "swap" in msg:
        data["swap_east_west"] = msg["swap"]
    if "visible" in msg:
        data["show_cardinals"] = msg["visible"]
    if "swapNS" in msg:
        data["swap_north_south"] = msg["swapNS"]
    if "angle" in msg:
        if not isfinite(msg["angle"]):
            connection.send_error(msg["id"], "invalid_format", "Invalid compass angle")
            return
        data["compass_angle"] = round(msg["angle"], 1)
    if data != entry.data:
        hass.config_entries.async_update_entry(entry, data=data)
    connection.send_result(
        msg["id"],
        {
            "swap": data.get("swap_east_west", False),
            "swapNS": data.get("swap_north_south", False),
            "angle": data.get("compass_angle", 0),
            "visible": data.get("show_cardinals", True),
        },
    )
