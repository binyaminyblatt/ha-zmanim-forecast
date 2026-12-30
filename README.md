<p align="center">
  <img src="custom_components/zmanim_forecast/brand/icon.png" alt="Zmanim Forecast" width="128" />
</p>

# Zmanim Forecast for Home Assistant

A lightweight companion integration that adds **future-day zmanim & Jewish Calendar forecasting** to Home Assistant using the built-in `hdate` library—returning equivalents for every single sensor and binary sensor provided by Home Assistant's built-in **Jewish Calendar** integration for any date range.

## Why We Built This Integration

For some reason, Home Assistant's built-in **Jewish Calendar** integration (`jewish_calendar`) only exposes **today's** zmanim (plus the single next candle lighting and havdalah) and has no built-in capability to look up another day's zmanim.

**Zmanim Forecast** solves this by exposing a `zmanim_forecast.get_zmanim` service (`SupportsResponse.ONLY`) powered by the exact same `hdate` engine Home Assistant already ships—so automations, Jinja templates, Assist, and custom dashboard cards can query **any future (or past) date endlessly** via `start_date`.

## Here's a Good Card That I Made

Looking for a dashboard card that uses this integration? **[Here's a good card that I made: Zmanim Card (`ha-zmanim-card`)](https://github.com/binyaminyblatt/ha-zmanim-card)** — an endless-scroll zmanim card with a pinned upcoming zman, Hebrew date & Parasha banners, live countdown, and Shabbat scroll lock.

## Installation

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=binyaminyblatt&repository=ha-zmanim-forecast&category=integration)

1. **One-click HACS install:** Click the badge above to add `binyaminyblatt/ha-zmanim-forecast` to HACS and install **Zmanim Forecast** (or add `https://github.com/binyaminyblatt/ha-zmanim-forecast` as a custom repository → **Integration**, or copy `custom_components/zmanim_forecast` into your `config/custom_components/zmanim_forecast` folder).
2. **Restart Home Assistant**.
3. Go to **Settings → Devices & Services → Add Integration → Zmanim Forecast**.

It automatically inherits your existing `jewish_calendar` settings (latitude, longitude, Israel/Diaspora, candle lighting & havdalah offsets), or falls back to Home Assistant's `latitude`, `longitude`, and `time_zone`.

## Service: `zmanim_forecast.get_zmanim`

| Parameter | Type | Default | Description |
|---|---|---|---|
| `start_date` | `date` | Today | Any start date (`YYYY-MM-DD`) — no limit on how far ahead |
| `days` | `int` | `14` | Number of consecutive days returned per call (`1–60`) |
| `diaspora` | `bool` | Auto | Override Israel/Diaspora rules |
| `candle_lighting_offset` | `int` | Auto (`18`/`40`) | Minutes before sunset |
| `havdalah_offset` | `int` | `0` | Minutes after sunset (`0` = default 3 stars / 8.5°) |

### Returned Data (per `YYYY-MM-DD`)
- **Calendar**: `date`, `hebrew_date`, `hebrew_date_he`, `weekly_torah_portion`, `parasha`, `parasha_he`, `holiday`, `holiday_he`, `daf_yomi`, `day_of_the_omer`
- **Binary**: `is_shabbat`, `is_yom_tov`, `erev_shabbat_hag`, `issur_melacha_in_effect`, `motzei_shabbat_hag`
- **Zmanim (ISO 8601)**: `alot_hashachar`, `misheyakir` (`earliest_time_for_talit_and_tefillin`), `netz_hachama`, `sof_zman_shma_mga`, `sof_zman_shma_gra`, `sof_zman_tefilla_mga`, `sof_zman_tefilla_gra`, `chatzot_hayom`, `mincha_gedola`, `mincha_ketana`, `plag_hamincha`, `candle_lighting`, `shkia`, `tzeit_hakochavim`, `tzeit_3_stars`, `havdalah`, `upcoming_shabbat_candle_lighting`, `upcoming_shabbat_havdalah`, `chatzot_halaila`
