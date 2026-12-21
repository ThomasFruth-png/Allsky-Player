"""Guided setup and reconfiguration for the standalone Allsky Player."""
from __future__ import annotations

import asyncio
from typing import Any

import voluptuous as vol

from homeassistant import config_entries
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import (
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
)

from .const import DOMAIN, SOURCE_KEYS, TITLE
from .media import base_url, probe, source_url

_PASSWORD = TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD))
_PRESETS = ("allsky", "indi_allsky", "manual")
_ALLSKY_LIVE = ("/current/image.jpg", "image.jpg", "/current/image.png", "image.png")
_INDI_ENDPOINTS = {
    suffix: (f"indi-allsky/{suffix}", suffix)
    for suffix in ("latestimage", "latesttimelapse?night=0", "latesttimelapse?night=1",
                   "lateststartrail", "latestkeogram?night=1")
}
_INDI = {
    "live": _INDI_ENDPOINTS["latestimage"],
    "day": _INDI_ENDPOINTS["latesttimelapse?night=0"],
    "night": _INDI_ENDPOINTS["latesttimelapse?night=1"],
    "startrails": _INDI_ENDPOINTS["lateststartrail"],
    "keogram": _INDI_ENDPOINTS["latestkeogram?night=1"],
}


class AllskyPlayerConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Connect the Allsky server, then test each explicitly named source."""

    VERSION = 1

    def __init__(self) -> None:
        self.settings: dict[str, Any] = {}
        self.suggested: dict[str, str] = {}
        self.entry: config_entries.ConfigEntry | None = None

    async def async_step_user(self, user_input: dict[str, Any] | None = None):
        """Start the single-instance flow."""
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        return await self._connection_step("user", user_input)

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None):
        """Keep existing settings and secrets out of form defaults."""
        self.entry = self._get_reconfigure_entry()
        return await self._connection_step("reconfigure", user_input)

    async def _connection_step(self, step: str, user_input: dict[str, Any] | None):
        defaults = self.entry.data if self.entry is not None else {}
        errors: dict[str, str] = {}
        if user_input is not None:
            try:
                base = base_url(user_input["base_url"])
            except (TypeError, ValueError):
                errors["base_url"] = "invalid_base"
            username = user_input.get("username", "").strip()
            password = user_input.get("password", "")
            if ":" in username or any(ord(char) < 32 for char in username):
                errors["username"] = "invalid_auth"
            if not username and password:
                errors["username"] = "invalid_auth"
            if not errors:
                keep_secret = (
                    self.entry is not None
                    and username == defaults.get("username", "")
                    and str(base) == defaults.get("base_url", "")
                    and not user_input.get("clear_password", False)
                )
                preset = user_input.get("preset", "allsky")
                self.settings = {
                    "base_url": str(base),
                    "username": username,
                    "password": (password or (defaults.get("password", "") if keep_secret else "")) if username else "",
                    "preset": preset,
                    "language": user_input.get("language", "en"),
                    "haptics": user_input.get("haptics", True),
                }
                self.suggested = (
                    dict(defaults.get("sources", {}))
                    if str(base) == defaults.get("base_url") and preset == defaults.get("preset", "allsky")
                    else await self._discover(preset)
                )
                return await self.async_step_sources()
        schema = {
            vol.Required("base_url", default=(user_input or defaults).get("base_url", "")): str,
            vol.Required("preset", default=(user_input or defaults).get("preset", "allsky")): vol.In(_PRESETS),
            vol.Optional("username", default=(user_input or defaults).get("username", "")): str,
            vol.Optional("password"): _PASSWORD,
            vol.Required("language", default=(user_input or defaults).get("language", "en")): vol.In({"en": "English", "de": "Deutsch"}),
            vol.Required("haptics", default=(user_input or defaults).get("haptics", True)): bool,
        }
        if self.entry is not None:
            schema[vol.Optional("clear_password", default=False)] = bool
        return self.async_show_form(step_id=step, data_schema=vol.Schema(schema), errors=errors)

    async def _discover(self, preset: str) -> dict[str, str]:
        """Only offer known paths that actually return the expected media."""
        if preset == "manual":
            return {}
        session = async_get_clientsession(self.hass)
        paths = _INDI if preset == "indi_allsky" else {"live": _ALLSKY_LIVE, "mini": ("/current/mini-timelapse.mp4", "mini-timelapse.mp4")}

        async def find(key: str, paths: tuple[str, ...]) -> tuple[str, str | None]:
            # Run candidates together: unreachable origins should not delay setup repeatedly.
            outcomes = await asyncio.gather(*(probe(session, self.settings, key, path) for path in paths))
            return key, next((path for path, error in zip(paths, outcomes) if error is None), None)

        result = await asyncio.gather(*(find(key, candidates) for key, candidates in paths.items()))
        return {key: value for key, value in result if value is not None}

    async def async_step_sources(self, user_input: dict[str, Any] | None = None):
        """Test the sources before writing the config entry."""
        errors: dict[str, str] = {}
        values = {key: str((user_input if user_input is not None else self.suggested).get(key, "")).strip()
                  for key in SOURCE_KEYS}
        if user_input is not None:
            if not values["live"]:
                errors["live"] = "required_live"
            for key, value in values.items():
                if value:
                    try:
                        source_url(self.settings["base_url"], value)
                    except (ValueError, TypeError):
                        errors[key] = "invalid_source"
            candidates = [(key, value) for key, value in values.items() if value and key not in errors]
            session = async_get_clientsession(self.hass)
            checks = await asyncio.gather(*(probe(session, self.settings, key, value) for key, value in candidates))
            for (key, _value), failure in zip(candidates, checks):
                if failure:
                    errors[key] = failure
            if not errors and user_input.get("test_only", False):
                errors["base"] = "test_success"
            elif not errors:
                sources = {key: value for key, value in values.items() if value}
                data = {**self.settings, "sources": sources}
                if self.entry is not None:
                    data["swap_east_west"] = self.entry.data.get("swap_east_west", False)
                    data["show_cardinals"] = self.entry.data.get("show_cardinals", True)
                    data["swap_north_south"] = self.entry.data.get("swap_north_south", False)
                    data["compass_angle"] = self.entry.data.get("compass_angle", 0)
                if self.entry is None:
                    return self.async_create_entry(title=TITLE, data=data)
                if self.entry.data.get("base_url") == data["base_url"]:
                    old_sources = self.entry.data.get("sources", {})
                    data["calibration"] = {
                        key: fit for key, fit in self.entry.data.get("calibration", {}).items()
                        if key in sources and old_sources.get(key) == sources[key]
                    }
                return self.async_update_reload_and_abort(self.entry, data=data)
        schema = {
            vol.Required("live", default=values["live"]): str,
            **{vol.Optional(key, default=values[key]): str for key in SOURCE_KEYS if key != "live"},
            vol.Optional("test_only", default=False): bool,
        }
        return self.async_show_form(step_id="sources", data_schema=vol.Schema(schema), errors=errors)
