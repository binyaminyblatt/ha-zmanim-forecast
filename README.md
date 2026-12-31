<p align="center">
  <img src="custom_components/zmanim_forecast/brand/icon.png" alt="Zmanim Forecast" width="128" />
</p>

# Zmanim Forecast for Home Assistant

> **Officially listed in HACS / Home Assistant Marketplace!** Search for **Zmanim Forecast** directly in HACS — no custom repository needed — and now with the **built-in opt-in Zmanim Card** included!

A **100% local, internet-free** companion integration that brings **future-day zmanim & Jewish Calendar forecasting** to Home Assistant using the built-in `hdate` library—returning equivalents for every single sensor and binary sensor provided by Home Assistant's built-in **Jewish Calendar** integration for any date range.

## Why We Built This Integration

Home Assistant's built-in **Jewish Calendar** integration (`jewish_calendar`) only exposes **today's** zmanim (plus the single next candle lighting and havdalah) and has no built-in way to look up another day's zmanim.

**Zmanim Forecast** solves this by exposing a `zmanim_forecast.get_zmanim` service (`SupportsResponse.ONLY`) powered by the exact same `hdate` engine Home Assistant already ships—so automations, Jinja templates, Assist, and the built-in dashboard card can query **any future (or past) date endlessly** via `start_date`, **completely offline with zero external API calls**.

## Built-In Dashboard Card (Opt-In, Zero Bloat)

**Zmanim Forecast** now includes **Zmanim Card** (`zmanim-forecast-card.js`) right out of the box—an endless-scroll zmanim dashboard card with a pinned upcoming zman, Hebrew date & Parasha banners, live countdown, and Shabbat scroll lock!

- **Zero bloat by default:** The card is **opt-in** and is **not** loaded by your browser unless you enable **Load Zmanim Dashboard Card (`zmanim-forecast-card.js`)** during setup or under **Settings → Devices & Services → Zmanim Forecast → Configure**.
- **Extra-precise sunrise & sunset:** For extra-precise sunrise and sunset (topographical visible horizon, *mishor*, or astronomical times to the second), please also install **[Chai Tables (`ha-chaitables`)](https://github.com/binyaminyblatt/ha-chaitables)** and select it under **Sunrise & Sunset Source** in the card editor.

## Installation

[![Open your Home Assistant instance and open a repository inside the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=binyaminyblatt&repository=ha-zmanim-forecast&category=integration)

1. **Install via HACS / Marketplace:**
   - Open **HACS** (or **Settings → Marketplace**) in Home Assistant, search for **Zmanim Forecast**, and click **Download** (or click the My Home Assistant badge above).
   - *Manual fallback:* Copy `custom_components/zmanim_forecast` into your `config/custom_components/zmanim_forecast` folder.
2. **Restart Home Assistant**.
3. Go to **Settings → Devices & Services → Add Integration → Zmanim Forecast** (or click [![Open your Home Assistant instance and start setting up a new integration.](https://my.home-assistant.io/badges/config_flow_start.svg)](https://my.home-assistant.io/redirect/config_flow_start/?domain=zmanim_forecast)).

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

## Support & Contributing

- **Star this repo!** If Zmanim Forecast helps you, please give it a **★ Star** on GitHub — it really helps others discover it!
- **Ideas & Pull Requests welcome:** We're very open to feature ideas, bug fixes, and pull requests! Our one guiding principle is keeping this a **completely local, internet-free** integration.

## Tzedakah-ware

This project is licensed under the **MIT License** (see `LICENSE`) — free to use, modify, and share with no obligations. That said, Zmanim Forecast is **tzedakah-ware**: if you enjoy using this integration, please consider giving some amount of money to *tzedakah* (charity).
