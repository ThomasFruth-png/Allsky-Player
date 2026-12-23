"""Retrieve only configured Allsky media from its own origin."""
from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator, Mapping
from contextlib import asynccontextmanager
from datetime import date, timedelta
import re
from typing import Any

from aiohttp import BasicAuth, ClientError, ClientSession, ClientTimeout, hdrs, web
from yarl import URL

from homeassistant.components.http import HomeAssistantView
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.util import dt as dt_util

from .const import DOMAIN, MEDIA_PATH, SOURCE_KEYS, STILL_TYPES, VIDEO_KEYS, VIDEO_TYPES

_REDIRECT_CODES = frozenset((301, 302, 303, 307, 308))
_RANGE_RE = re.compile(r"bytes=(?:[0-9]{1,18}-[0-9]{0,18}|-[0-9]{1,18})")
_SIZES = re.compile(r"(?:[0-9]{1,18}|\*)")
_CONTENT_RANGE_RE = re.compile(r"bytes (?:[0-9]{1,18}-[0-9]{1,18}|\*)/(?:[0-9]{1,18}|\*)")
_TIMELIMIT = ClientTimeout(total=None, connect=8, sock_connect=6, sock_read=15)
_PROBE_TIMEOUT = ClientTimeout(total=7)
_REDIRECT_LIMIT = 3
_DATE_TOKEN = "YYYYMMDD"
_ARCHIVE_LOOKBACK = 14  # Today plus the preceding 14 calendar days.
_ARCHIVE_TIMEOUT = 15
_DATE_RE = re.compile(r"[0-9]{8}")
_VIDEO_SUFFIX_TYPES = {
    ".mp4": "video/mp4", ".m4v": "video/mp4", ".mov": "video/quicktime",
    ".webm": "video/webm",
}
_SEPARATORS = re.compile(r"[\\\x00-\x20\x7f]")


class MediaError(Exception):
    """The configured source could not provide supported media."""

    def __init__(self, status: int = 0) -> None:
        self.status = status
        super().__init__("Allsky media request failed")


def _safe_url(value: str) -> URL:
    """Parse a local or absolute address without browser/parser ambiguity."""
    if not value or _SEPARATORS.search(value) or len(value) > 2048:
        raise ValueError("Invalid address")
    try:
        url = URL(value)
        if url.user is not None or url.password is not None or url.fragment:
            raise ValueError("Unsupported address")
        _ = url.port
        return url
    except (ValueError, UnicodeError) as err:
        raise ValueError("Invalid address") from err


def base_url(value: str) -> URL:
    """Validate the admin-supplied Allsky base address."""
    value = value.strip()
    if "://" not in value:
        value = f"http://{value}"
    url = _safe_url(value)
    if url.scheme not in ("http", "https") or not url.host or url.query:
        raise ValueError("Allsky address must use HTTP or HTTPS")
    return url.with_path(f"{url.path.rstrip('/')}/")


def source_url(base: str | URL, value: str, *, against: URL | None = None) -> URL:
    """Resolve a saved path or redirect, fenced to the original Allsky origin."""
    origin = base_url(base) if isinstance(base, str) else base
    value = value.strip()
    if value.startswith("//"):
        raise ValueError("Use a full address or a relative path")
    url = (against or origin).join(_safe_url(value))
    if (url.scheme, url.raw_host, url.port) != (origin.scheme, origin.raw_host, origin.port):
        raise ValueError("Source must use the configured Allsky origin")
    return url


def current_entry(hass: HomeAssistant):
    """Get the only loaded v0.1 instance."""
    return hass.data.get(DOMAIN, {}).get("entry")


def _media_type(response, source: str) -> str | None:
    content_type = response.content_type
    if source not in VIDEO_KEYS:
        return content_type if content_type in STILL_TYPES else None
    if content_type in VIDEO_TYPES:
        return "video/mp4" if content_type in ("application/mp4", "video/x-m4v") else content_type
    if content_type == "application/octet-stream":
        return next((kind for suffix, kind in _VIDEO_SUFFIX_TYPES.items()
                     if response.url.path.lower().endswith(suffix)), None)
    return None


@asynccontextmanager
async def upstream(
    session: ClientSession,
    settings: Mapping[str, Any],
    value: str,
    *,
    range_header: str | None = None,
    method: str = "GET",
    timeout: ClientTimeout = _TIMELIMIT,
) -> AsyncIterator:
    """Follow at most three same-origin redirects without leaking credentials."""
    base = base_url(settings["base_url"])
    target = source_url(base, value)
    auth = None
    if settings.get("username"):
        auth = BasicAuth(settings["username"], settings.get("password", ""), encoding="utf-8")
    headers = {"Accept-Encoding": "identity"}
    if range_header:
        headers[hdrs.RANGE] = range_header
    visited: set[URL] = set()
    for _ in range(_REDIRECT_LIMIT + 1):
        if target in visited:
            raise MediaError()
        visited.add(target)
        async with session.request(
            method,
            target,
            auth=auth,
            headers=headers,
            allow_redirects=False,
            auto_decompress=False,
            timeout=timeout,
        ) as response:
            if response.status not in _REDIRECT_CODES:
                yield response
                return
            location = response.headers.get(hdrs.LOCATION)
            if not location:
                raise MediaError(response.status)
            try:
                target = source_url(base, location, against=target)
            except ValueError as err:
                raise MediaError(response.status) from err
    raise MediaError()


async def _probe_value(session: ClientSession, settings: Mapping[str, Any], source: str, value: str) -> str | None:
    """Validate the source with a bounded request, without downloading a clip."""
    try:
        async with asyncio.timeout(8):
            async with upstream(session, settings, value, range_header="bytes=0-63", timeout=_PROBE_TIMEOUT) as response:
                if response.status in (404, 410):
                    return "missing_media"
                if response.status in (400, 405, 416, 501):
                    fallback = True
                elif response.status in (401, 403):
                    return "invalid_auth"
                else:
                    fallback = False
                    if response.status not in (200, 206) or not _media_type(response, source):
                        return "invalid_media"
                    return None if await response.content.read(1) else "invalid_media"
            if fallback:
                async with upstream(session, settings, value, timeout=_PROBE_TIMEOUT) as response:
                    if response.status in (401, 403):
                        return "invalid_auth"
                    if response.status in (404, 410):
                        return "missing_media"
                    if response.status != 200 or not _media_type(response, source):
                        return "invalid_media"
                    return None if await response.content.read(1) else "invalid_media"
    except ValueError:
        return "invalid_source"
    except MediaError:
        return "invalid_media"
    except (ClientError, TimeoutError, OSError):
        return "cannot_connect"
    return "invalid_media"


def archive_template(value: str) -> bool:
    """Recognize the documented token, not fixed dates or INDI endpoints."""
    return _DATE_TOKEN in value


def archive_value(settings: Mapping[str, Any], value: str, day: str) -> str:
    """Expand only a valid calendar date into the configured same-origin URL."""
    if not archive_template(value) or not _DATE_RE.fullmatch(day):
        raise ValueError("Invalid archive date")
    parsed = date(int(day[:4]), int(day[4:6]), int(day[6:]))
    age = (dt_util.now().date() - parsed).days
    # A signed playback URL may cross midnight within its one-hour lifetime.
    if not 0 <= age <= _ARCHIVE_LOOKBACK + 1:
        raise ValueError("Archive date outside search window")
    original = source_url(settings["base_url"], value)
    if _DATE_TOKEN not in original.raw_path and _DATE_TOKEN not in original.raw_query_string:
        raise ValueError("Date token must be in the path or query")
    return str(source_url(settings["base_url"], str(original).replace(_DATE_TOKEN, day)))


async def resolve_archive(
    session: ClientSession, settings: Mapping[str, Any], source: str, value: str,
) -> tuple[str | None, str | None]:
    """Find newest available dated media, without fetching complete files.

    A missing object permits looking back; authentication, connection and
    invalid-media failures do not. The search has one total deadline.
    """
    if not archive_template(value):
        return None, "invalid_source"
    today = dt_util.now().date()  # Home Assistant's configured local timezone.
    try:
        async with asyncio.timeout(_ARCHIVE_TIMEOUT):
            for offset in range(_ARCHIVE_LOOKBACK + 1):
                day = (today - timedelta(days=offset)).strftime("%Y%m%d")
                candidate = archive_value(settings, value, day)
                failure = await _probe_value(session, settings, source, candidate)
                if failure is None:
                    return day, None
                if failure != "missing_media":
                    return None, failure
    except ValueError:
        return None, "invalid_source"
    except TimeoutError:
        return None, "cannot_connect"
    return None, "missing_media"


async def probe(session: ClientSession, settings: Mapping[str, Any], source: str, value: str) -> str | None:
    """Validate a fixed URL or the same date template used by playback."""
    if archive_template(value):
        _, error = await resolve_archive(session, settings, source, value)
        return "invalid_media" if error == "missing_media" else error
    error = await _probe_value(session, settings, source, value)
    return "invalid_media" if error == "missing_media" else error


class AllskyMediaView(HomeAssistantView):
    """Proxy a saved source key, never a URL from a browser request."""

    url = f"{MEDIA_PATH}/{{source}}"
    extra_urls = [f"{MEDIA_PATH}/{{source}}/{{archive_day}}"]
    name = "api:allsky_player:media"
    requires_auth = True

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass

    async def get(self, request: web.Request, source: str, archive_day: str | None = None) -> web.StreamResponse:
        """Stream a request, preserving single-range video seeking."""
        return await self._serve(request, source, "GET", archive_day)

    async def head(self, request: web.Request, source: str, archive_day: str | None = None) -> web.StreamResponse:
        """Return response headers without loading the complete media."""
        return await self._serve(request, source, "HEAD", archive_day)

    async def _serve(self, request: web.Request, source: str, method: str, archive_day: str | None = None) -> web.StreamResponse:
        entry = current_entry(self.hass)
        if entry is None or source not in SOURCE_KEYS:
            raise web.HTTPNotFound()
        value = entry.data.get("sources", {}).get(source)
        if not value:
            raise web.HTTPNotFound()
        range_header = request.headers.get(hdrs.RANGE)
        if range_header is not None and not _RANGE_RE.fullmatch(range_header):
            raise web.HTTPBadRequest(text="Unsupported Range header")
        if archive_template(value):
            if archive_day is None:
                archive_day, failure = await resolve_archive(
                    async_get_clientsession(self.hass), entry.data, source, value,
                )
                if failure == "missing_media":
                    raise web.HTTPNotFound()
                if failure or archive_day is None:
                    raise web.HTTPBadGateway(text="Allsky archive could not be resolved")
            try:
                value = archive_value(entry.data, value, archive_day)
            except ValueError:
                raise web.HTTPNotFound() from None
        elif archive_day is not None:
            raise web.HTTPNotFound()
        response_out = None
        try:
            async with upstream(
                async_get_clientsession(self.hass),
                entry.data,
                value,
                range_header=range_header,
                method=method,
            ) as response:
                if response.status == 416:
                    content_range = response.headers.get(hdrs.CONTENT_RANGE, "")
                    if _CONTENT_RANGE_RE.fullmatch(content_range):
                        raise web.HTTPRequestRangeNotSatisfiable(headers={hdrs.CONTENT_RANGE: content_range})
                    raise web.HTTPRequestRangeNotSatisfiable()
                if response.status == 404:
                    raise web.HTTPNotFound()
                if response.status not in (200, 206) or not (content_type := _media_type(response, source)):
                    raise web.HTTPBadGateway(text="Allsky source did not return supported media")
                if response.headers.get(hdrs.CONTENT_ENCODING, "identity").lower() != "identity":
                    raise web.HTTPBadGateway(text="Allsky source returned an unsupported encoding")
                headers = {
                    hdrs.CONTENT_TYPE: content_type,
                    hdrs.CACHE_CONTROL: "private, no-store",
                    "X-Content-Type-Options": "nosniff",
                    "Content-Security-Policy": "default-src 'none'; sandbox",
                    "Cross-Origin-Resource-Policy": "same-origin",
                }
                length = response.headers.get(hdrs.CONTENT_LENGTH, "")
                if _SIZES.fullmatch(length) and length != "*":
                    headers[hdrs.CONTENT_LENGTH] = length
                content_range = response.headers.get(hdrs.CONTENT_RANGE, "")
                if response.status == 206:
                    if not _CONTENT_RANGE_RE.fullmatch(content_range):
                        raise web.HTTPBadGateway(text="Allsky source returned an invalid Content-Range")
                    headers[hdrs.CONTENT_RANGE] = content_range
                if response.status == 206 or response.headers.get(hdrs.ACCEPT_RANGES, "").lower() == "bytes":
                    headers[hdrs.ACCEPT_RANGES] = "bytes"
                response_out = web.StreamResponse(status=response.status, headers=headers)
                await response_out.prepare(request)
                if method != "HEAD":
                    async for chunk in response.content.iter_chunked(64 * 1024):
                        await response_out.write(chunk)
                await response_out.write_eof()
                return response_out
        except (ClientError, OSError, TimeoutError, MediaError, ValueError):
            if response_out is None:
                raise web.HTTPBadGateway(text="Allsky source could not be reached") from None
            # A partial response cannot be turned into a second HTTP response.
            if request.transport is not None:
                request.transport.close()
            return response_out
