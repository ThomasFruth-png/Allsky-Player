"""Constants for the standalone Allsky Player."""
DOMAIN = "allsky_player"
TITLE = "Allsky Player"
PANEL = "allsky-player"
STATIC_PATH = "/allsky-player-assets"
PLAYER_MODULE = f"{STATIC_PATH}/player.js?v=0.1.13-20261223.1"
MEDIA_PATH = "/api/allsky_player/media"
SOURCE_KEYS = ("live", "mini", "day", "night", "full24", "startrails", "keogram")
VIDEO_KEYS = frozenset(("mini", "day", "night", "full24"))
STILL_TYPES = frozenset(("image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"))
VIDEO_TYPES = frozenset(("video/mp4", "video/webm", "video/quicktime", "video/x-m4v", "application/mp4"))
