"""Zmanim Forecast companion integration for Home Assistant.

Provides `zmanim_forecast.get_zmanim` using Home Assistant's bundled `hdate`
library, returning equivalents for every sensor and binary_sensor exposed by
Home Assistant's built-in `jewish_calendar` integration for any date range.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from hdate import HDateInfo, Location, Zmanim
import voluptuous as vol

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse, SupportsResponse
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType
from homeassistant.util import dt as dt_util

from .const import DOMAIN, SERVICE_GET_ZMANIM

SERVICE_SCHEMA = vol.Schema(
    {
        vol.Optional("start_date"): cv.date,
        vol.Optional("days", default=14): vol.All(vol.Coerce(int), vol.Range(min=1, max=60)),
        vol.Optional("diaspora"): cv.boolean,
        vol.Optional("candle_lighting_offset"): vol.All(vol.Coerce(int), vol.Range(min=10, max=60)),
        vol.Optional("havdalah_offset"): vol.All(vol.Coerce(int), vol.Range(min=0, max=90)),
    }
)

MONTH_EN = {
    "TISHREI": "Tishrei", "MARCHESHVAN": "Cheshvan", "KISLEV": "Kislev", "TEVET": "Tevet",
    "SHVAT": "Shevat", "ADAR": "Adar", "ADAR_I": "Adar I", "ADAR_II": "Adar II",
    "NISAN": "Nisan", "IYAR": "Iyar", "SIVAN": "Sivan", "TAMMUZ": "Tammuz",
    "AV": "Av", "ELUL": "Elul",
}

PARASHA_EN = {
    "בראשית": "Bereshit", "נח": "Noach", "לך לך": "Lech-Lecha", "וירא": "Vayera",
    "חיי שרה": "Chayei Sara", "תולדות": "Toldot", "ויצא": "Vayetzei", "וישלח": "Vayishlach",
    "וישב": "Vayeshev", "מקץ": "Miketz", "ויגש": "Vayigash", "ויחי": "Vayechi",
    "שמות": "Shemot", "וארא": "Vaera", "בא": "Bo", "בשלח": "Beshalach",
    "יתרו": "Yitro", "משפטים": "Mishpatim", "תרומה": "Terumah", "תצווה": "Tetzaveh",
    "תצוה": "Tetzaveh", "כי תשא": "Ki Tisa", "ויקהל": "Vayakhel", "פקודי": "Pekudei",
    "ויקרא": "Vayikra", "צו": "Tzav", "שמיני": "Shmini", "תזריע": "Tazria",
    "מצורע": "Metzora", "אחרי מות": "Achrei Mot", "קדושים": "Kedoshim", "אמור": "Emor",
    "בהר": "Behar", "בחוקותי": "Bechukotai", "במדבר": "Bamidbar", "נשא": "Nasso",
    "בהעלותך": "Beha'alotcha", "שלח": "Sh'lach", "קרח": "Korach", "חקת": "Chukat",
    "בלק": "Balak", "פנחס": "Pinchas", "מטות": "Matot", "מסעי": "Masei",
    "דברים": "Devarim", "ואתחנן": "Vaetchanan", "עקב": "Eikev", "ראה": "Re'eh",
    "שופטים": "Shoftim", "כי תצא": "Ki Teitzei", "כי תבוא": "Ki Tavo", "נצבים": "Nitzavim",
    "וילך": "Vayeilech", "האזינו": "Ha'Azinu", "וזאת הברכה": "Vezot Habracha",
    "ויקהל-פקודי": "Vayakhel-Pekudei", "תזריע-מצורע": "Tazria-Metzora",
    "אחרי מות-קדושים": "Achrei Mot-Kedoshim", "בהר-בחוקותי": "Behar-Bechukotai",
    "חקת-בלק": "Chukat-Balak", "מטות-מסעי": "Matot-Masei", "נצבים-וילך": "Nitzavim-Vayeilech",
}


def _get_jewish_calendar_defaults(hass: HomeAssistant) -> dict[str, Any]:
    """Read defaults from the first configured jewish_calendar entry, if any."""
    entries = hass.config_entries.async_entries("jewish_calendar")
    if not entries:
        return {}
    entry = entries[0]

    # Prefer the loaded jewish_calendar coordinator data so location (including
    # elevation/timezone) and offsets match the built-in integration identically.
    runtime = getattr(entry, "runtime_data", None)
    jc_data = getattr(runtime, "data", None) if runtime is not None else None
    if jc_data is not None:
        loc = getattr(jc_data, "location", None)
        return {
            "location": loc,
            "latitude": getattr(loc, "latitude", None) if loc is not None else None,
            "longitude": getattr(loc, "longitude", None) if loc is not None else None,
            "altitude": getattr(loc, "altitude", None) if loc is not None else None,
            "time_zone": getattr(loc, "timezone", None) if loc is not None else None,
            "diaspora": getattr(jc_data, "diaspora", None),
            "candle_lighting_offset": getattr(jc_data, "candle_lighting_offset", None),
            "havdalah_offset": getattr(jc_data, "havdalah_offset", None),
        }

    data = {**entry.data, **entry.options}
    return {
        "location": None,
        "latitude": data.get("latitude"),
        "longitude": data.get("longitude"),
        "altitude": data.get("elevation"),
        "time_zone": data.get("time_zone"),
        "diaspora": data.get("diaspora"),
        "candle_lighting_offset": data.get("candle_lighting_minutes_before_sunset"),
        "havdalah_offset": data.get("havdalah_minutes_after_sunset"),
    }


def _zman_iso(val: Any) -> str | None:
    if val is None:
        return None
    dt = getattr(val, "local", val)
    if isinstance(dt, datetime):
        return dt.isoformat()
    return None


def _register_service(hass: HomeAssistant) -> None:
    if hass.services.has_service(DOMAIN, SERVICE_GET_ZMANIM):
        return

    async def handle_get_zmanim(call: ServiceCall) -> ServiceResponse:
        defaults = _get_jewish_calendar_defaults(hass)
        tz_name = str(
            defaults.get("time_zone")
            if defaults.get("time_zone") is not None
            else hass.config.time_zone
        )
        lat = (
            defaults.get("latitude")
            if defaults.get("latitude") is not None
            else hass.config.latitude
        )
        lng = (
            defaults.get("longitude")
            if defaults.get("longitude") is not None
            else hass.config.longitude
        )
        altitude = (
            defaults.get("altitude")
            if defaults.get("altitude") is not None
            else hass.config.elevation
        )

        diaspora = call.data.get("diaspora")
        if diaspora is None:
            diaspora = defaults.get("diaspora")
        if diaspora is None:
            diaspora = tz_name not in ("Asia/Jerusalem", "Asia/Tel_Aviv")

        candle_offset = call.data.get("candle_lighting_offset")
        if candle_offset is None:
            candle_offset = defaults.get("candle_lighting_offset")
        if candle_offset is None:
            candle_offset = 40 if not diaspora and abs(lat - 31.77) < 0.25 else 18

        havdalah_offset = call.data.get("havdalah_offset")
        if havdalah_offset is None:
            havdalah_offset = defaults.get("havdalah_offset")
        if havdalah_offset is None:
            havdalah_offset = 0

        start: date = call.data.get("start_date") or dt_util.now().date()
        days_count: int = call.data["days"]

        default_loc = defaults.get("location")
        if default_loc is not None and call.data.get("diaspora") is None:
            location = default_loc
        else:
            location = Location(
                name=hass.config.location_name or "Home",
                latitude=lat,
                longitude=lng,
                timezone=tz_name,
                altitude=altitude or 0,
                diaspora=bool(diaspora),
            )

        result_days: dict[str, Any] = {}
        for offset in range(days_count):
            cur = start + timedelta(days=offset)
            tomorrow = cur + timedelta(days=1)
            hinfo = HDateInfo(cur, diaspora=bool(diaspora))
            hinfo_tmrw = HDateInfo(tomorrow, diaspora=bool(diaspora))

            zman = Zmanim(
                date=cur,
                location=location,
                candle_lighting_offset=int(candle_offset),
                havdalah_offset=int(havdalah_offset),
            )
            z_times = zman.zmanim

            days_to_fri = (4 - cur.weekday()) % 7
            next_fri = cur + timedelta(days=days_to_fri)
            next_sat = next_fri + timedelta(days=1)
            shab_cl = Zmanim(
                date=next_fri,
                location=location,
                candle_lighting_offset=int(candle_offset),
                havdalah_offset=int(havdalah_offset),
            ).candle_lighting
            shab_hav = Zmanim(
                date=next_sat,
                location=location,
                candle_lighting_offset=int(candle_offset),
                havdalah_offset=int(havdalah_offset),
            ).havdalah

            is_shabbat = cur.weekday() == 5
            is_yom_tov = bool(getattr(hinfo, "is_yom_tov", False))
            tmrw_yom_tov = bool(getattr(hinfo_tmrw, "is_yom_tov", False))
            is_erev_shabbat_hag = (cur.weekday() == 4) or (tmrw_yom_tov and not is_yom_tov)
            is_motzei_shabbat_hag = (is_shabbat or is_yom_tov) and not (
                tomorrow.weekday() == 5 or tmrw_yom_tov
            )

            hd = hinfo.hdate
            hdate_he = str(hd)
            month_en = MONTH_EN.get(hd.month.name, hd.month.name.title())
            hdate_en = f"{hd.day} {month_en} {hd.year}"

            par_raw = getattr(hinfo, "parasha", None)
            par_he = str(par_raw) if par_raw and str(par_raw) not in ("None", "none", "") else None
            par_en = PARASHA_EN.get(par_he, par_he) if par_he else None

            hols = getattr(hinfo, "holidays", None) or []
            hol_str = ", ".join(str(h) for h in hols) if hols else None
            omer = getattr(hinfo, "omer", None)
            omer_day = getattr(omer, "total_days", 0) if omer else 0
            daf = getattr(hinfo, "daf_yomi", None)

            result_days[cur.isoformat()] = {
                "date": hdate_en,
                "hebrew_date": hdate_en,
                "hebrew_date_he": hdate_he,
                "weekly_torah_portion": par_en,
                "parasha": par_en,
                "parasha_he": par_he,
                "holiday": hol_str,
                "holiday_he": hol_str,
                "daf_yomi": str(daf) if daf else None,
                "daf_yomi_he": str(daf) if daf else None,
                "day_of_the_omer": int(omer_day or 0),
                "is_shabbat": is_shabbat,
                "is_yom_tov": is_yom_tov,
                "erev_shabbat_hag": is_erev_shabbat_hag,
                "issur_melacha_in_effect": is_shabbat or is_yom_tov,
                "motzei_shabbat_hag": is_motzei_shabbat_hag,
                "zmanim": {
                    "alot_hashachar": _zman_iso(z_times.get("alot_hashachar")),
                    "misheyakir": _zman_iso(z_times.get("talit_and_tefillin")),
                    "earliest_time_for_talit_and_tefillin": _zman_iso(z_times.get("talit_and_tefillin")),
                    "netz_hachama": _zman_iso(z_times.get("netz_hachama")),
                    "sof_zman_shma_mga": _zman_iso(z_times.get("sof_zman_shema_mga")),
                    "sof_zman_shma_gra": _zman_iso(z_times.get("sof_zman_shema_gra")),
                    "sof_zman_tefilla_mga": _zman_iso(z_times.get("sof_zman_tfilla_mga")),
                    "sof_zman_tefilla_gra": _zman_iso(z_times.get("sof_zman_tfilla_gra")),
                    "chatzot_hayom": _zman_iso(z_times.get("chatzot_hayom")),
                    "mincha_gedola": _zman_iso(z_times.get("mincha_gedola")),
                    "mincha_ketana": _zman_iso(z_times.get("mincha_ketana")),
                    "plag_hamincha": _zman_iso(z_times.get("plag_hamincha")),
                    "candle_lighting": _zman_iso(zman.candle_lighting),
                    "shkia": _zman_iso(z_times.get("shkia")),
                    "tzeit_hakochavim": _zman_iso(z_times.get("tset_hakohavim")),
                    "tzeit_3_stars": _zman_iso(z_times.get("tset_hakohavim_shabbat")),
                    "havdalah": _zman_iso(zman.havdalah),
                    "upcoming_shabbat_candle_lighting": _zman_iso(shab_cl),
                    "upcoming_shabbat_havdalah": _zman_iso(shab_hav),
                    "chatzot_halaila": _zman_iso(z_times.get("chatzot_halayla")),
                },
            }

        return {"days": result_days}

    hass.services.async_register(
        DOMAIN,
        SERVICE_GET_ZMANIM,
        handle_get_zmanim,
        schema=SERVICE_SCHEMA,
        supports_response=SupportsResponse.ONLY,
    )


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Set up Zmanim Forecast from YAML if configured."""
    _register_service(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Set up Zmanim Forecast from a config entry."""
    _register_service(hass)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Unload a config entry."""
    return True
