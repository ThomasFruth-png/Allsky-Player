"""Integration-level media tests with real aiohttp upstream and HA API doubles.

Run: python tests/test_archive_paths.py (requires aiohttp and yarl).
Home Assistant's router/authentication are represented by doubles, not by a
running HA instance. The actual Allsky resolver, serving and signing handlers
are exercised end to end against local HTTP servers.
"""
import asyncio
from datetime import datetime, timezone, timedelta
from pathlib import Path
import sys
import types
import unittest

from aiohttp import BasicAuth, ClientSession, web
from aiohttp.test_utils import TestServer

def module(name, **attrs):
    result = types.ModuleType(name)
    result.__dict__.update(attrs)
    sys.modules[name] = result
    return result

def decorator(*_args, **_kwargs):
    return lambda fn: fn

def identity(fn):
    return fn

module("voluptuous", Required=lambda x: x, Optional=lambda x: x,
       In=lambda x: x, All=lambda *x: x, Any=lambda *x: x,
       Schema=lambda x: x, Coerce=lambda x: x, Range=lambda **x: x)
module("homeassistant")
module("homeassistant.components")
module("homeassistant.components.frontend")
module("homeassistant.components.panel_custom")
module("homeassistant.components.websocket_api", websocket_command=decorator, async_response=identity)
module("homeassistant.components.http", HomeAssistantView=object, StaticPathConfig=object)
module("homeassistant.components.http.auth", async_sign_path=lambda hass, path, expiry, **kwargs: path+"?mock_authSig=1")
module("homeassistant.config_entries", ConfigEntry=object)
module("homeassistant.core", HomeAssistant=object, callback=identity)
module("homeassistant.helpers")
module("homeassistant.helpers.aiohttp_client", async_get_clientsession=lambda hass: hass.session)
module("homeassistant.helpers.typing", ConfigType=dict)
module("homeassistant.util")
dt = module("homeassistant.util.dt", now=lambda: datetime(2026,12,23,0,15,tzinfo=timezone(timedelta(hours=1))))
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"custom_components"))
from allsky_player import ws_sign_media
from allsky_player.media import AllskyMediaView, resolve_archive, probe, archive_value

class Connection:
    refresh_token_id = "test"
    def send_error(self, *args): self.result = ("error", args)
    def send_result(self, _, result): self.result = result

class ArchiveTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.calls = []
        self.files = {}
        self.overrides = {}
        self.auth = BasicAuth("camera","test").encode()
        app = web.Application()
        app.router.add_route("*", "/{path:.*}", self.upstream)
        self.server = TestServer(app)
        await self.server.start_server()
        self.session = ClientSession()
        self.settings = {"base_url":str(self.server.make_url("/")), "username":"camera", "password":"test",
                         "sources":{"full24":"/allsky/videos/allsky-YYYYMMDD.mp4",
                                    "startrails":"/allsky/startrails/startrails-YYYYMMDD.jpg",
                                    "keogram":"/allsky/keograms/keogram-YYYYMMDD.jpg",
                                    "live":"/current/image.jpg", "mini":"/current/mini-timelapse.mp4"}}
        self.hass = types.SimpleNamespace(session=self.session,
            data={"allsky_player":{"entry":types.SimpleNamespace(data=self.settings)}})
        self.view = AllskyMediaView(self.hass)
        proxy = web.Application()
        for route in [self.view.url,*self.view.extra_urls]:
            proxy.router.add_route("GET",route,lambda req: self.view.get(req,**req.match_info))
            proxy.router.add_route("HEAD",route,lambda req: self.view.head(req,**req.match_info))
        self.proxy = TestServer(proxy)
        await self.proxy.start_server()

    async def asyncTearDown(self):
        await self.session.close()
        await self.proxy.close()
        await self.server.close()

    async def upstream(self, req):
        self.calls.append((req.path_qs, req.method,req.headers.get("Range")))
        if req.headers.get("Authorization") != self.auth:
            return web.Response(status=401)
        if req.path_qs in self.overrides:
            return self.overrides[req.path_qs]()
        if req.path_qs not in self.files:
            return web.Response(status=404)
        typ, data = self.files[req.path_qs]
        bounds = req.headers.get("Range")
        if bounds:
            start,end=bounds.removeprefix("bytes=").split("-")
            start=int(start); end=min(int(end) if end else len(data)-1,len(data)-1)
            return web.Response(body=data[start:end+1],status=206,content_type=typ,
                                headers={"Content-Range":f"bytes {start}-{end}/{len(data)}","Accept-Ranges":"bytes"})
        return web.Response(body=data,content_type=typ,headers={"Accept-Ranges":"bytes"})

    def video(self, day, value):
        self.files[f"/allsky/videos/allsky-{day}.mp4"]=("video/mp4",value)

    async def sign(self, key):
        c=Connection()
        await ws_sign_media(self.hass,c,{"id":1,"source":key})
        return c.result

    async def test_video_latest_and_pinned_seeking(self):
        self.video("20261222", b"yesterday-clip"*10)
        value=self.settings["sources"]["full24"]
        self.assertIsNone(await probe(self.session,self.settings,"full24",value))
        signed=(await self.sign("full24"))["path"]
        self.assertIn("/full24/20261222?",signed)
        self.video("20261223", b"today-clip"*10)
        async with self.session.get(self.proxy.make_url(signed),headers={"Range":"bytes=10-19"}) as res:
            self.assertEqual(res.status,206)
            self.assertEqual(await res.read(),(b"yesterday-clip"*10)[10:20])
            self.assertEqual(res.headers["Content-Range"],"bytes 10-19/140")
        async with self.session.head(self.proxy.make_url(signed)) as res:
            self.assertEqual(res.status,200)
            self.assertEqual(res.headers["Content-Length"],"140")
        self.assertIn("/full24/20261223?",(await self.sign("full24"))["path"])
        async with self.session.get(self.proxy.make_url(signed)) as res:
            self.assertEqual(await res.read(),b"yesterday-clip"*10)

    async def test_independent_images(self):
        self.files["/allsky/startrails/startrails-20261222.jpg"]=("image/jpeg",b"trails")
        self.files["/allsky/keograms/keogram-20261219.jpg"]=("image/jpeg",b"keogram")
        for key, data in [("startrails",b"trails"),("keogram",b"keogram")]:
            async with self.session.get(self.proxy.make_url(f"/api/allsky_player/media/{key}")) as res:
                self.assertEqual(res.status,200); self.assertEqual(await res.read(),data)
        self.files["/allsky/keograms/keogram-20261223.jpg"]=("image/jpeg",b"new")
        async with self.session.get(self.proxy.make_url("/api/allsky_player/media/keogram")) as res:
            self.assertEqual(await res.read(),b"new")

    async def test_unchanged_fixed_paths_and_indi(self):
        for path in ["/current/mini-timelapse.mp4","/indi-allsky/latesttimelapse?night=1","/allsky/videos/allsky-20261219.mp4"]:
            self.settings["sources"]["mini"]=path
            self.files[path]=("video/mp4",b"fixed"*30)
            self.calls.clear()
            signed=(await self.sign("mini"))["path"]
            self.assertEqual(signed,"/api/allsky_player/media/mini?mock_authSig=1")
            self.assertEqual(self.calls,[])
            async with self.session.get(self.proxy.make_url(signed),headers={"Range":"bytes=0-4"}) as res:
                self.assertEqual(await res.read(),b"fixed")
            self.assertEqual(self.calls,[(path,"GET","bytes=0-4")])

    async def test_bounded_missing_search(self):
        result=await resolve_archive(self.session,self.settings,"full24",self.settings["sources"]["full24"])
        self.assertEqual(result,(None,"missing_media"))
        self.assertEqual(len(self.calls),15)
        self.assertIn("20261209",self.calls[-1][0])
        self.assertTrue(all(call[2]=="bytes=0-63" for call in self.calls))

    async def test_failures_dont_scan_history(self):
        path="/allsky/videos/allsky-20261223.mp4"
        for response, error in [(lambda:web.Response(status=401),"invalid_auth"),
                                (lambda:web.Response(status=403),"invalid_auth"),
                                (lambda:web.Response(status=500),"invalid_media"),
                                (lambda:web.Response(text="login"),"invalid_media"),
                                (lambda:web.HTTPFound("http://example.invalid/elsewhere"),"invalid_media")]:
            self.calls.clear(); self.overrides[path]=response
            self.assertEqual(await resolve_archive(self.session,self.settings,"full24",self.settings["sources"]["full24"]),(None,error))
            self.assertEqual(len(self.calls),1)
        self.settings["password"]="wrong"
        self.overrides.clear()
        self.assertEqual(await probe(self.session,self.settings,"full24",self.settings["sources"]["full24"]),"invalid_auth")

    async def test_invalid_dates_and_origin(self):
        for day in ["20261224","20260230","20261101","../../etc","20261223a"]:
            with self.assertRaises(ValueError): archive_value(self.settings,self.settings["sources"]["full24"],day)
        for template in ["http://example.invalid/YYYYMMDD.mp4","//example.invalid/YYYYMMDD.mp4"]:
            self.assertEqual(await resolve_archive(self.session,self.settings,"full24",template),(None,"invalid_source"))
        signed=(await self.sign("mini"))["path"]
        async with self.session.get(self.proxy.make_url(signed.replace("/mini?","/mini/20261222?"))) as res:
            self.assertEqual(res.status,404)

    async def test_year_boundary_and_multiple_tokens(self):
        old=dt.now
        dt.now=lambda:datetime(2027,1,1,0,30,tzinfo=timezone(timedelta(hours=1)))
        try:
            self.files["/archive/20261231/allsky-20261231.mp4"]=("video/mp4", b"year")
            self.assertEqual(await resolve_archive(self.session,self.settings,"full24","/archive/YYYYMMDD/allsky-YYYYMMDD.mp4"),("20261231",None))
        finally: dt.now=old

if __name__=="__main__":
    unittest.main(verbosity=2)
