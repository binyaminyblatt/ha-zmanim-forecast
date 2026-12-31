/**
 * Zmanim Card v2.1.2 — Endless-scroll Halachic Times & Hebrew Calendar card for Home Assistant
 *
 * Powered by Home Assistant's built-in `hdate` library via the `zmanim_forecast`
 * companion integration (no custom solar/NOAA math), with optional ChaiTables
 * (`chaitables`) sunrise/sunset override.
 */

const CARD_VERSION = "2.1.2";

function escapeHtml(val) {
  if (val === null || val === undefined) return "";
  return String(val)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeCssColor(val) {
  if (typeof val !== "string") return "";
  const trimmed = val.trim();
  if (!trimmed) return "";
  if (/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(trimmed)) return trimmed;
  if (/^[a-zA-Z]{1,30}$/.test(trimmed)) return trimmed;
  if (/^(rgb|rgba|hsl|hsla)\(\s*[0-9.%,\s/-]+\)$/.test(trimmed)) return trimmed;
  if (/^var\(\s*--[a-zA-Z0-9_-]+(\s*,\s*[^;{}<>()"']+)?\)$/.test(trimmed)) return trimmed;
  return "";
}

const CHAITABLES_SOURCE_MAP = {
  chaitables_visible: { sunrise: "visible_sunrise", sunset: "visible_sunset" },
  chaitables_mishor: { sunrise: "mishor_sunrise", sunset: "mishor_sunset" },
  chaitables_astronomical: { sunrise: "astronomical_sunrise", sunset: "astronomical_sunset" },
};

const ZMANIM_CATALOG = [
  { key: "alot_hashachar",        he: "עלות השחר",          en: "Alot HaShachar (Dawn)",        defaultOn: true },
  { key: "misheyakir",            he: "משיכיר",             en: "Misheyakir (Talit & Tefillin)", defaultOn: true },
  { key: "netz_hachama",          he: "הנץ החמה",           en: "Sunrise (Netz)",               defaultOn: true },
  { key: "sof_zman_shma_mga",     he: "סוף זמן ק״ש מג״א",   en: "Sof Zman Shema (MGA)",         defaultOn: true },
  { key: "sof_zman_shma_gra",     he: "סוף זמן ק״ש גר״א",   en: "Sof Zman Shema (GRA)",         defaultOn: true },
  { key: "sof_zman_tefilla_mga",  he: "סוף זמן תפילה מג״א", en: "Sof Zman Tefilla (MGA)",       defaultOn: true },
  { key: "sof_zman_tefilla_gra",  he: "סוף זמן תפילה גר״א", en: "Sof Zman Tefilla (GRA)",       defaultOn: true },
  { key: "chatzot_hayom",         he: "חצות היום",          en: "Chatzot (Midday)",             defaultOn: true },
  { key: "mincha_gedola",         he: "מנחה גדולה",         en: "Mincha Gedola",                defaultOn: true },
  { key: "mincha_ketana",         he: "מנחה קטנה",          en: "Mincha Ketana",                defaultOn: false },
  { key: "plag_hamincha",         he: "פלג המנחה",          en: "Plag HaMincha",                defaultOn: false },
  { key: "candle_lighting",       he: "הדלקת נרות",         en: "Candle Lighting",              defaultOn: true },
  { key: "shkia",                 he: "שקיעה",              en: "Sunset (Shkia)",               defaultOn: true },
  { key: "tzeit_hakochavim",      he: "צאת הכוכבים",        en: "Nightfall (Tzeit)",            defaultOn: true },
  { key: "tzeit_3_stars",         he: "צאת הכוכבים (ג׳ כוכבים)", en: "Tzeit (3 Stars)",         defaultOn: false },
  { key: "havdalah",              he: "הבדלה",              en: "Havdalah",                     defaultOn: true },
  { key: "chatzot_halaila",       he: "חצות הלילה",         en: "Chatzot HaLaila (Midnight)",    defaultOn: false },
];

const HA_ENTITY_MAP = {
  alot_hashachar: "sensor.jewish_calendar_halachic_dawn_alot_hashachar",
  misheyakir: "sensor.jewish_calendar_earliest_time_for_talit_and_tefillin",
  netz_hachama: "sensor.jewish_calendar_halachic_sunrise_netz_hachama",
  sof_zman_shma_mga: "sensor.jewish_calendar_latest_time_for_shma_mg_a",
  sof_zman_shma_gra: "sensor.jewish_calendar_latest_time_for_shma_gr_a",
  sof_zman_tefilla_mga: "sensor.jewish_calendar_latest_time_for_tefilla_mg_a",
  sof_zman_tefilla_gra: "sensor.jewish_calendar_latest_time_for_tefilla_gr_a",
  chatzot_hayom: "sensor.jewish_calendar_halachic_midday_chatzot_hayom",
  mincha_gedola: "sensor.jewish_calendar_mincha_gedola",
  mincha_ketana: "sensor.jewish_calendar_mincha_ketana",
  plag_hamincha: "sensor.jewish_calendar_plag_hamincha",
  candle_lighting: "sensor.jewish_calendar_upcoming_candle_lighting",
  shkia: "sensor.jewish_calendar_sunset_shkia",
  tzeit_hakochavim: "sensor.jewish_calendar_nightfall_t_set_hakochavim",
  tzeit_3_stars: "sensor.jewish_calendar_nightfall_t_set_hakochavim_3_stars",
  havdalah: "sensor.jewish_calendar_upcoming_havdalah",
};

const ZMAN_MAP = Object.fromEntries(ZMANIM_CATALOG.map((z) => [z.key, z]));

function getZonedYMD(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    y: parseInt(map.year, 10),
    m: parseInt(map.month, 10),
    d: parseInt(map.day, 10),
  };
}

function addDaysYMD(y, m, d, delta) {
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
}

function ymdKey(y, m, d) {
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

class ZmanimCard extends HTMLElement {
  static getStubConfig() {
    return {
      title: "",
      language: "he",
      time_format: "12h",
      show_seconds: false,
      sunrise_sunset_source: "zmanim_forecast",
      highlight_position: 3,
      visible_rows: 10,
      auto_reset_seconds: 30,
      show_header: true,
      show_jump_controls: true,
      show_countdown: true,
      shabbat_lock: true,
      fill_height: false,
      highlight_color: "",
      appearance: "glass",
      zmanim: ZMANIM_CATALOG.filter((z) => z.defaultOn).map((z) => z.key),
    };
  }

  static getConfigElement() {
    return document.createElement("zmanim-card-editor");
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = null;
    this._dayCache = new Map();
    this._daysLoaded = 13;
    this._userScrolled = false;
    this._programmaticScrollUntil = 0;
    this._resetTimer = null;
    this._tickTimer = null;
    this._rendered = false;
    this._serviceMissing = false;
    this._fetching = false;
    this._lastShabbatLocked = false;
    this._lastRenderedYMDKey = null;
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    const defaultKeys = ZMANIM_CATALOG.filter((z) => z.defaultOn).map((z) => z.key);
    this._config = {
      title: config.title ?? "",
      language: config.language ?? "he",
      time_format: config.time_format ?? "12h",
      show_seconds: config.show_seconds === true,
      sunrise_sunset_source: config.sunrise_sunset_source ?? "zmanim_forecast",
      highlight_position: Math.max(1, Math.min(12, parseInt(config.highlight_position ?? 3, 10) || 3)),
      visible_rows: Math.max(4, Math.min(20, parseInt(config.visible_rows ?? 10, 10) || 10)),
      row_height: config.row_height ?? 44,
      auto_reset_seconds: config.auto_reset_seconds ?? 30,
      show_header: config.show_header !== false,
      show_jump_controls: config.show_jump_controls !== false,
      show_countdown: config.show_countdown !== false,
      shabbat_lock: config.shabbat_lock !== false,
      shabbat_entity: config.shabbat_entity ?? "binary_sensor.jewish_calendar_issur_melacha_in_effect",
      fill_height: config.fill_height === true,
      highlight_color: config.highlight_color ?? "",
      appearance: config.appearance ?? "glass",
      in_israel: config.in_israel ?? null,
      candle_lighting_minutes: config.candle_lighting_minutes ?? null,
      havdalah_minutes: config.havdalah_minutes ?? null,
      zmanim: Array.isArray(config.zmanim) && config.zmanim.length > 0 ? config.zmanim : defaultKeys,
      custom_labels: config.custom_labels ?? {},
    };
    this._dayCache.clear();
    this._daysLoaded = 13;
    this._userScrolled = false;
    if (this._hass) {
      this._loadRangeAndRender(0, 14, true);
    } else {
      this._renderAll(true);
    }
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) {
      this._loadRangeAndRender(0, 14, true);
    }
  }

  connectedCallback() {
    this._startTicker();
    if (this._rendered) {
      this._updateHighlightAndClock();
    }
  }

  disconnectedCallback() {
    if (this._tickTimer) clearInterval(this._tickTimer);
    if (this._resetTimer) clearTimeout(this._resetTimer);
    this._tickTimer = null;
    this._resetTimer = null;
  }

  getCardSize() {
    return Math.ceil((this._config.visible_rows || 10) * 0.7) + (this._config.show_header ? 1 : 0);
  }

  _startTicker() {
    if (this._tickTimer) clearInterval(this._tickTimer);
    this._tickTimer = setInterval(() => this._updateHighlightAndClock(), 15000);
  }

  _getTimeZone() {
    return this._hass?.config?.time_zone || "Asia/Jerusalem";
  }

  async _fetchDaysFromHA(startYMD, count) {
    if (!this._hass || this._fetching) return false;
    this._fetching = true;
    try {
      const startDateStr = ymdKey(startYMD.y, startYMD.m, startYMD.d);
      const serviceData = {
        start_date: startDateStr,
        days: count,
      };
      if (this._config.in_israel !== null && this._config.in_israel !== undefined) {
        serviceData.diaspora = !this._config.in_israel;
      }
      if (this._config.candle_lighting_minutes != null) {
        serviceData.candle_lighting_offset = this._config.candle_lighting_minutes;
      }
      if (this._config.havdalah_minutes != null) {
        serviceData.havdalah_offset = this._config.havdalah_minutes;
      }

      const zmanimPromise = this._hass.callWS({
        type: "call_service",
        domain: "zmanim_forecast",
        service: "get_zmanim",
        service_data: serviceData,
        return_response: true,
      });

      const chaiMap = CHAITABLES_SOURCE_MAP[this._config.sunrise_sunset_source];
      const shouldFetchChai = Boolean(chaiMap && this._hass?.services?.chaitables?.get_times);
      const chaiPromise = shouldFetchChai
        ? this._hass
            .callWS({
              type: "call_service",
              domain: "chaitables",
              service: "get_times",
              service_data: {
                start_date: startDateStr,
                days: Math.min(60, Math.max(1, count)),
              },
              return_response: true,
            })
            .catch(() => null)
        : Promise.resolve(null);

      const [resp, chaiResp] = await Promise.all([zmanimPromise, chaiPromise]);

      const days = resp?.response?.days || resp?.days;
      const chaiDays = chaiResp?.response?.days || chaiResp?.days || null;
      if (days && typeof days === "object") {
        this._serviceMissing = false;
        for (const [k, val] of Object.entries(days)) {
          const chaiDay = chaiDays?.[k];
          if (chaiMap && chaiDay && val?.zmanim) {
            const mergedZmanim = { ...val.zmanim };
            if (chaiDay[chaiMap.sunrise]) mergedZmanim.netz_hachama = chaiDay[chaiMap.sunrise];
            if (chaiDay[chaiMap.sunset]) mergedZmanim.shkia = chaiDay[chaiMap.sunset];
            this._dayCache.set(k, { ...val, zmanim: mergedZmanim });
          } else {
            this._dayCache.set(k, val);
          }
        }
        return true;
      }
      return false;
    } catch (_err) {
      this._serviceMissing = true;
      return false;
    } finally {
      this._fetching = false;
    }
  }

  async _loadRangeAndRender(startOffset, count, snapToPinned) {
    const tz = this._getTimeZone();
    const todayYMD = getZonedYMD(new Date(), tz);
    const startYMD = addDaysYMD(todayYMD.y, todayYMD.m, todayYMD.d, startOffset);
    await this._fetchDaysFromHA(startYMD, count);
    this._renderAll(snapToPinned);
  }

  _buildFallbackTodayFromSensors(todayKey, tz) {
    if (!this._hass?.states) return null;
    const zmanim = {};
    for (const [zKey, entityId] of Object.entries(HA_ENTITY_MAP)) {
      const st = this._hass.states[entityId];
      if (!st || !st.state) continue;
      const parsed = Date.parse(st.state);
      if (isNaN(parsed)) continue;
      const entYMD = getZonedYMD(new Date(parsed), tz);
      if (ymdKey(entYMD.y, entYMD.m, entYMD.d) === todayKey) {
        zmanim[zKey] = st.state;
      }
    }
    const hd = this._hass.states["sensor.jewish_calendar_date"]?.state || "";
    const par = this._hass.states["sensor.jewish_calendar_weekly_torah_portion"]?.state || null;
    const hol = this._hass.states["sensor.jewish_calendar_holiday"]?.state || null;
    return {
      hebrew_date: hd,
      hebrew_date_he: hd,
      parasha: par,
      parasha_he: par,
      holiday: hol,
      holiday_he: hol,
      is_shabbat: new Date().getDay() === 6,
      is_yom_tov: false,
      zmanim,
    };
  }

  _isShabbatLocked(now, tz) {
    if (!this._config.shabbat_lock) return false;
    if (this._config.shabbat_entity && this._hass?.states?.[this._config.shabbat_entity]) {
      return this._hass.states[this._config.shabbat_entity].state === "on";
    }
    const todayYMD = getZonedYMD(new Date(now), tz);
    const todayData = this._dayCache.get(ymdKey(todayYMD.y, todayYMD.m, todayYMD.d));
    if (!todayData) return false;
    const z = todayData.zmanim || {};
    if (todayData.is_shabbat || todayData.is_yom_tov) {
      const hav = z.havdalah ? Date.parse(z.havdalah) : NaN;
      return isNaN(hav) ? true : now < hav;
    }
    const cl = z.candle_lighting ? Date.parse(z.candle_lighting) : NaN;
    return !isNaN(cl) && now >= cl;
  }

  _formatCountdown(diffMs, isHe) {
    if (!Number.isFinite(diffMs) || diffMs <= 0) return "";
    const mins = Math.max(1, Math.ceil(diffMs / 60000));
    if (mins < 60) return isHe ? `בעוד ${mins} דק׳` : `in ${mins}m`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (isHe) return m === 0 ? `בעוד ${h} ש׳` : `בעוד ${h}ש׳ ${m}ד׳`;
    return m === 0 ? `in ${h}h` : `in ${h}h ${m}m`;
  }

  _formatTime(ms, tz, zKey = null) {
    const use24 = this._config.time_format === "24h";
    const opts = {
      timeZone: tz,
      hour: use24 ? "2-digit" : "numeric",
      minute: "2-digit",
      hour12: !use24,
    };
    const isSunriseOrSunset = zKey === "netz_hachama" || zKey === "shkia";
    if (this._config.show_seconds && isSunriseOrSunset) {
      opts.second = "2-digit";
    }
    return new Date(ms).toLocaleTimeString(use24 ? "en-GB" : "en-US", opts);
  }

  _formatGregorianBanner(y, m, d, tz) {
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const locale = this._hass?.locale?.language || "en-US";
    return dt.toLocaleDateString(locale, {
      timeZone: tz,
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  }

  _getZmanLabel(key) {
    if (this._config.custom_labels?.[key]) return this._config.custom_labels[key];
    const meta = ZMAN_MAP[key];
    if (!meta) return key;
    if (this._config.language === "en") return meta.en;
    if (this._config.language === "both") return `${meta.he} · ${meta.en}`;
    return meta.he;
  }

  _buildDayBlock(offset, baseYMD, tz) {
    const { y, m, d } = addDaysYMD(baseYMD.y, baseYMD.m, baseYMD.d, offset);
    const key = ymdKey(y, m, d);
    let data = this._dayCache.get(key);
    if (!data && offset === 0) {
      data = this._buildFallbackTodayFromSensors(key, tz);
    }
    if (!data) return null;

    const entries = [];
    for (const item of this._config.zmanim) {
      const zKey = typeof item === "string" ? item : item.key;
      const customLabel = typeof item === "object" && item.label ? item.label : null;
      const iso = data.zmanim?.[zKey];
      if (!iso) continue;
      const t = Date.parse(iso);
      if (isNaN(t)) continue;
      entries.push({
        key: zKey,
        t,
        label: customLabel || this._getZmanLabel(zKey),
        isCandleOrHavdalah: zKey === "candle_lighting" || zKey === "havdalah",
      });
    }
    entries.sort((a, b) => a.t - b.t);

    const isHe = this._config.language !== "en";
    let relLabel = "";
    if (offset === 0) relLabel = isHe ? "היום" : "Today";
    else if (offset === 1) relLabel = isHe ? "מחר" : "Tomorrow";
    else if (offset === 2) relLabel = isHe ? "מחרתיים" : "In 2 days";
    else relLabel = isHe ? `בעוד ${offset} ימים` : `+${offset} days`;

    const hebStr = isHe ? (data.hebrew_date_he || data.hebrew_date || "") : (data.hebrew_date || "");
    const gregStr = this._formatGregorianBanner(y, m, d, tz);
    const hol = isHe ? (data.holiday_he || data.holiday || "") : (data.holiday || "");
    const shab = data.is_shabbat ? (isHe ? "שבת" : "Shabbat") : "";
    const parRaw = isHe ? (data.parasha_he || data.parasha || "") : (data.parasha || "");
    const par = data.is_shabbat && parRaw ? (isHe ? `פרשת ${parRaw}` : `Parashat ${parRaw}`) : "";

    return {
      offset,
      dayKey: key,
      relLabel,
      hebStr,
      gregStr,
      badge: [shab, par, hol].filter(Boolean).join(" • "),
      entries,
    };
  }

  _renderAll(snapToPinned = false) {
    if (!this.shadowRoot) return;
    const tz = this._getTimeZone();
    const now = Date.now();
    const todayYMD = getZonedYMD(new Date(now), tz);
    this._lastRenderedYMDKey = ymdKey(todayYMD.y, todayYMD.m, todayYMD.d);
    const isHe = this._config.language !== "en";
    const rowH = this._config.row_height || 44;
    const visibleRows = this._config.visible_rows || 10;
    const listHeight = visibleRows * (rowH + 6) + 2;

    const days = [];
    for (let off = 0; off <= this._daysLoaded; off++) {
      const blk = this._buildDayBlock(off, todayYMD, tz);
      if (blk) days.push(blk);
    }

    let nextKey = null;
    for (const day of days) {
      for (const e of day.entries) {
        if (e.t > now) {
          nextKey = `${day.dayKey}:${e.key}`;
          break;
        }
      }
      if (nextKey) break;
    }

    const todayBlock = days.find((d) => d.offset === 0);
    const shabbatLocked = this._isShabbatLocked(now, tz);
    this._lastShabbatLocked = shabbatLocked;
    const appearance = this._config.appearance;
    const isThemeCard = appearance === "card";
    const cardBg =
      appearance === "transparent"
        ? "transparent"
        : isThemeCard
        ? "var(--ha-card-background, var(--card-background-color, #1c1c1e))"
        : "rgba(0, 0, 0, 0.42)";
    const cardBorder =
      appearance === "transparent"
        ? "none"
        : "1px solid var(--ha-card-border-color, rgba(255, 255, 255, 0.12))";
    const textMain = isThemeCard ? "var(--primary-text-color, #ffffff)" : "#ffffff";
    const textMuted = isThemeCard ? "var(--secondary-text-color, #94a3b8)" : "#b0bec5";
    const rowPassedBg = isThemeCard ? "rgba(127, 127, 127, 0.06)" : "rgba(0, 0, 0, 0.2)";
    const rowFutureBg = isThemeCard ? "var(--secondary-background-color, rgba(127, 127, 127, 0.1))" : "rgba(255, 255, 255, 0.05)";
    const bannerBg = isThemeCard ? "var(--secondary-background-color, rgba(127, 127, 127, 0.12))" : "rgba(255, 255, 255, 0.07)";
    const bannerBorder = isThemeCard ? "var(--divider-color, rgba(127, 127, 127, 0.2))" : "rgba(255, 255, 255, 0.1)";
    const safeHighlight = sanitizeCssColor(this._config.highlight_color);
    const goldColor = safeHighlight || (isThemeCard ? "var(--zman-highlight-color, #d97706)" : "#ffd54f");
    const goldSoft = safeHighlight || (isThemeCard ? "var(--zman-highlight-color, #d97706)" : "#ffe082");

    const rowsHtml = days.map((day) => this._renderDayGroupHtml(day, now, nextKey, tz)).join("");

    const noticeHtml = this._serviceMissing
      ? `<div class="setup-notice">
           Install the <a href="https://github.com/binyaminyblatt/ha-zmanim-forecast" target="_blank" rel="noopener noreferrer"><strong>Zmanim Forecast</strong></a> integration (<code>zmanim_forecast</code>) to load future days from Home Assistant's <code>hdate</code> engine.
         </div>`
      : "";

    const headerHtml = this._config.show_header
      ? `
        <div class="card-header">
          <div class="header-left">
            ${this._config.title ? `<div class="card-title">${escapeHtml(this._config.title)}</div>` : ""}
            <div class="header-hebrew"><bdi>${todayBlock ? escapeHtml(todayBlock.hebStr) : ""}</bdi></div>
            ${todayBlock?.badge ? `<div class="header-badge">${escapeHtml(todayBlock.badge)}</div>` : ""}
          </div>
          ${
            this._config.show_jump_controls && !shabbatLocked && !this._serviceMissing
              ? `<div class="header-controls">
                  <button class="ctrl-btn" data-jump="now">${isHe ? "עכשיו" : "Now"}</button>
                  <button class="ctrl-btn" data-jump="tomorrow">${isHe ? "מחר" : "+1d"}</button>
                  <button class="ctrl-btn" data-jump="week">${isHe ? "+שבוע" : "+1w"}</button>
                </div>`
              : shabbatLocked
              ? `<div class="shabbat-lock-pill">${isHe ? "שבת שלום" : "Shabbat Lock"}</div>`
              : ""
          }
        </div>
      `
      : "";

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          ${this._config.fill_height ? "height: 100%;" : ""}
          --zman-row-height: ${rowH}px;
        }
        ha-card {
          ${this._config.fill_height ? "display: flex; flex-direction: column; height: 100%;" : ""}
          background: ${cardBg};
          border: ${cardBorder};
          border-radius: var(--ha-card-border-radius, 16px);
          backdrop-filter: ${appearance === "glass" ? "blur(8px)" : "none"};
          -webkit-backdrop-filter: ${appearance === "glass" ? "blur(8px)" : "none"};
          overflow: hidden;
          position: relative;
          color: ${textMain};
          font-family: var(--ha-card-header-font-family, inherit);
          box-shadow: ${appearance === "transparent" ? "none" : "var(--ha-card-box-shadow, 0 4px 20px rgba(0,0,0,0.25))"};
        }
        .card-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 12px 16px 8px;
          border-bottom: 1px solid ${bannerBorder};
          direction: ${isHe ? "rtl" : "ltr"};
          flex-shrink: 0;
        }
        .header-left { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; min-width: 0; }
        .card-title { font-size: 15px; font-weight: 700; color: ${textMain}; }
        .header-hebrew { font-size: 16px; font-weight: 600; color: ${goldColor}; }
        .header-badge, .shabbat-lock-pill {
          font-size: 12px; padding: 2px 8px; border-radius: 999px;
          background: rgba(255, 213, 79, 0.14); border: 1px solid rgba(255, 213, 79, 0.35); color: ${goldSoft};
          flex-shrink: 0;
        }
        .header-controls { display: flex; gap: 6px; flex-shrink: 0; }
        .ctrl-btn {
          background: ${rowFutureBg}; border: 1px solid ${bannerBorder}; color: ${textMain};
          border-radius: 8px; padding: 4px 9px; font-size: 12px; font-weight: 600; cursor: pointer;
        }
        .ctrl-btn:hover { background: rgba(255, 213, 79, 0.18); border-color: rgba(255, 213, 79, 0.45); color: ${goldColor}; }
        .scroll-container {
          ${this._config.fill_height ? "flex: 1 1 0; min-height: 240px; height: 100%;" : `height: ${listHeight}px;`}
          overflow-y: ${shabbatLocked ? "hidden" : "auto"};
          overflow-x: hidden;
          ${shabbatLocked ? "touch-action: none; pointer-events: none; user-select: none;" : ""}
          padding: 8px 12px;
          box-sizing: border-box;
          scrollbar-width: thin;
          scrollbar-color: rgba(127, 127, 127, 0.3) transparent;
        }
        .scroll-container::-webkit-scrollbar { width: 5px; }
        .scroll-container::-webkit-scrollbar-thumb { background: rgba(127, 127, 127, 0.3); border-radius: 999px; }
        .setup-notice {
          margin: 8px 12px 0; padding: 8px 12px; border-radius: 8px; font-size: 12px;
          background: rgba(255, 193, 7, 0.14); border: 1px solid rgba(255, 193, 7, 0.35); color: ${goldSoft};
        }
        .setup-notice a { color: ${goldColor}; text-decoration: underline; }
        .day-banner {
          display: flex; align-items: center; justify-content: space-between; gap: 8px;
          direction: ${isHe ? "rtl" : "ltr"}; padding: 6px 12px; margin: 8px 0 6px; border-radius: 8px;
          background: ${bannerBg}; border: 1px solid ${bannerBorder}; font-size: 12.5px; color: ${textMuted};
        }
        .day-banner.is-today { background: rgba(255, 213, 79, 0.08); border-color: rgba(255, 213, 79, 0.25); }
        .banner-main, .banner-sub { display: flex; align-items: center; gap: 6px; white-space: nowrap; min-width: 0; overflow: hidden; }
        .banner-main { font-weight: 600; }
        .banner-rel { color: ${goldColor}; flex-shrink: 0; }
        .banner-sep { opacity: 0.45; flex-shrink: 0; }
        .banner-heb { color: ${textMain}; overflow: hidden; text-overflow: ellipsis; }
        .banner-sub { font-size: 11.5px; color: ${textMuted}; }
        .banner-badge { color: ${goldSoft}; font-weight: 600; overflow: hidden; text-overflow: ellipsis; }
        .zman-row {
          display: flex; justify-content: space-between; align-items: center;
          direction: ${isHe ? "rtl" : "ltr"}; height: var(--zman-row-height); box-sizing: border-box;
          padding: 0 14px; margin: 0 0 6px 0; border-radius: 10px; font-size: clamp(14px, 2.2vh, 19px);
          line-height: 1.15; white-space: nowrap; overflow: hidden;
        }
        .zman-row.is-passed { color: ${textMuted}; background: ${rowPassedBg}; border: 1px solid transparent; }
        .zman-row.is-future { color: ${textMain}; background: ${rowFutureBg}; border: 1px solid transparent; }
        .zman-row.is-special { border-color: rgba(255, 213, 79, 0.28); }
        .zman-row.is-next { color: ${goldColor}; background: rgba(255, 213, 79, 0.16); border: 1px solid rgba(255, 213, 79, 0.52); font-weight: 700; }
        .zman-left-group { display: flex; align-items: center; gap: 8px; min-width: 0; overflow: hidden; }
        .zman-name { overflow: hidden; text-overflow: ellipsis; }
        .zman-countdown {
          font-size: 11.5px; font-weight: 600; padding: 2px 7px; border-radius: 999px;
          background: rgba(255, 213, 79, 0.18); border: 1px solid rgba(255, 213, 79, 0.35); color: ${goldSoft}; flex-shrink: 0;
        }
        .zman-time { direction: ltr; font-variant-numeric: tabular-nums; flex-shrink: 0; ${isHe ? "margin-right: 12px;" : "margin-left: 12px;"} }
        .back-to-now {
          position: absolute; bottom: 14px; left: 50%; transform: translateX(-50%) translateY(16px);
          opacity: 0; pointer-events: none; background: rgba(15, 23, 42, 0.92); color: #ffd54f;
          border: 1px solid rgba(255, 213, 79, 0.5); border-radius: 999px; padding: 6px 14px;
          font-size: 12.5px; font-weight: 700; cursor: pointer; z-index: 5; transition: opacity 0.2s ease, transform 0.2s ease;
        }
        .back-to-now.visible { opacity: 1; pointer-events: auto; transform: translateX(-50%) translateY(0); }
      </style>
      <ha-card>
        ${headerHtml}
        ${noticeHtml}
        <div class="scroll-container" id="scroller">${rowsHtml}</div>
        <button class="back-to-now" id="backNowBtn">${isHe ? "↑ חזור לזמן הנוכחי" : "↑ Back to Current"}</button>
      </ha-card>
    `;

    this._bindEvents();
    this._rendered = true;
    if (snapToPinned || !this._userScrolled) {
      requestAnimationFrame(() => this._snapToPinned(false));
    }
  }

  _bindEvents() {
    const scroller = this.shadowRoot.getElementById("scroller");
    const backBtn = this.shadowRoot.getElementById("backNowBtn");
    if (!scroller) return;

    const markScrolled = () => {
      if (Date.now() < (this._programmaticScrollUntil || 0)) {
        this._updateBackButtonVisibility();
        return;
      }
      this._userScrolled = true;
      this._updateBackButtonVisibility();
      this._scheduleAutoReset();
      if (!this._serviceMissing && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 350) {
        this._appendMoreDays(14);
      }
    };

    scroller.addEventListener("scroll", markScrolled, { passive: true });
    for (const ev of ["wheel", "touchstart", "pointerdown"]) {
      scroller.addEventListener(ev, () => { if (this._userScrolled) this._scheduleAutoReset(); }, { passive: true });
    }
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        this._userScrolled = false;
        this._snapToPinned(true);
        this._updateBackButtonVisibility();
      });
    }
    this.shadowRoot.querySelectorAll("[data-jump]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-jump");
        if (target === "now") {
          this._userScrolled = false;
          this._snapToPinned(true);
          this._updateBackButtonVisibility();
        } else if (target === "tomorrow") {
          this._scrollToOffset(1);
        } else if (target === "week") {
          this._scrollToOffset(7);
        }
      });
    });
  }

  _renderDayGroupHtml(day, now, nextKey, tz) {
    const isHe = this._config.language !== "en";
    const bannerHtml = `
      <div class="day-banner ${day.offset === 0 ? "is-today" : ""}" data-day="${escapeHtml(day.dayKey)}" data-offset="${escapeHtml(day.offset)}">
        <div class="banner-main">
          <span class="banner-rel">${escapeHtml(day.relLabel)}</span>
          <span class="banner-sep">•</span>
          <span class="banner-heb"><bdi>${escapeHtml(day.hebStr)}</bdi></span>
        </div>
        <div class="banner-sub">
          ${day.badge ? `<span class="banner-badge">${escapeHtml(day.badge)}</span>` : ""}
          <span class="banner-greg">${escapeHtml(day.gregStr)}</span>
        </div>
      </div>
    `;
    const itemsHtml = day.entries
      .map((e) => {
        const id = `${day.dayKey}:${e.key}`;
        const isNext = id === nextKey;
        const passed = e.t <= now;
        const cls = isNext ? "is-next" : passed ? "is-passed" : "is-future";
        const accent = e.isCandleOrHavdalah && !passed ? "is-special" : "";
        const cdText = isNext && this._config.show_countdown ? this._formatCountdown(e.t - now, isHe) : "";
        return `
          <div class="zman-row ${cls} ${accent}" data-id="${escapeHtml(id)}" data-ts="${escapeHtml(e.t)}">
            <span class="zman-left-group">
              <span class="zman-name"><bdi>${escapeHtml(e.label)}</bdi></span>
              ${cdText ? `<span class="zman-countdown">${escapeHtml(cdText)}</span>` : ""}
            </span>
            <span class="zman-time">${escapeHtml(this._formatTime(e.t, tz, e.key))}</span>
          </div>
        `;
      })
      .join("");
    return `<div class="day-group" data-offset="${escapeHtml(day.offset)}">${bannerHtml}${itemsHtml}</div>`;
  }

  async _appendMoreDays(count = 14) {
    const scroller = this.shadowRoot?.getElementById("scroller");
    if (!scroller || this._appendingDays || this._fetching) return;
    this._appendingDays = true;
    try {
      const tz = this._getTimeZone();
      const now = Date.now();
      const todayYMD = getZonedYMD(new Date(now), tz);
      const startOff = this._daysLoaded + 1;
      const startYMD = addDaysYMD(todayYMD.y, todayYMD.m, todayYMD.d, startOff);
      const ok = await this._fetchDaysFromHA(startYMD, count);
      if (!ok) return;

      let html = "";
      for (let off = startOff; off < startOff + count; off++) {
        const day = this._buildDayBlock(off, todayYMD, tz);
        if (day) html += this._renderDayGroupHtml(day, now, null, tz);
      }
      this._daysLoaded = startOff + count - 1;
      scroller.insertAdjacentHTML("beforeend", html);
    } finally {
      this._appendingDays = false;
    }
  }

  _scrollToOffset(offset) {
    const scroller = this.shadowRoot.getElementById("scroller");
    if (!scroller) return;
    const banner = scroller.querySelector(`.day-banner[data-offset="${offset}"]`);
    if (banner) {
      this._userScrolled = true;
      const scrollerRect = scroller.getBoundingClientRect();
      const bannerRect = banner.getBoundingClientRect();
      const bannerTop = scroller.scrollTop + (bannerRect.top - scrollerRect.top);
      this._programmaticScrollUntil = Date.now() + 800;
      scroller.scrollTo({ top: Math.max(0, bannerTop - 8), behavior: "smooth" });
      this._updateBackButtonVisibility();
      this._scheduleAutoReset();
    }
  }

  _getPinnedScrollTop() {
    const scroller = this.shadowRoot?.getElementById("scroller");
    if (!scroller) return 0;
    const nextEl = scroller.querySelector(".zman-row.is-next");
    if (!nextEl) return 0;
    const rowH = this._config.row_height || 44;
    const rowStride = rowH + 6;
    const pos = Math.max(1, this._config.highlight_position || 3);
    const padTop = 8;
    const scrollerRect = scroller.getBoundingClientRect();
    const nextRect = nextEl.getBoundingClientRect();
    const nextTopInScroller = scroller.scrollTop + (nextRect.top - scrollerRect.top);
    return Math.max(0, nextTopInScroller - (padTop + (pos - 1) * rowStride));
  }

  _snapToPinned(smooth = false) {
    const scroller = this.shadowRoot?.getElementById("scroller");
    if (!scroller) return;
    const targetTop = this._getPinnedScrollTop();
    this._programmaticScrollUntil = Date.now() + (smooth ? 800 : 120);
    if (smooth) scroller.scrollTo({ top: targetTop, behavior: "smooth" });
    else scroller.scrollTop = targetTop;
    this._updateBackButtonVisibility();
  }

  _updateBackButtonVisibility() {
    const scroller = this.shadowRoot?.getElementById("scroller");
    const backBtn = this.shadowRoot?.getElementById("backNowBtn");
    if (!scroller || !backBtn) return;
    const diff = Math.abs(scroller.scrollTop - this._getPinnedScrollTop());
    if (this._userScrolled && diff > 24) backBtn.classList.add("visible");
    else backBtn.classList.remove("visible");
  }

  _scheduleAutoReset() {
    if (this._resetTimer) clearTimeout(this._resetTimer);
    const sec = Number(this._config.auto_reset_seconds ?? 30);
    if (!sec || sec <= 0) return;
    this._resetTimer = setTimeout(() => {
      this._userScrolled = false;
      this._snapToPinned(true);
      this._updateBackButtonVisibility();
    }, sec * 1000);
  }

  _updateHighlightAndClock() {
    if (!this._rendered || !this.shadowRoot) return;
    const now = Date.now();
    const tz = this._getTimeZone();
    const todayYMD = getZonedYMD(new Date(now), tz);
    const todayKey = ymdKey(todayYMD.y, todayYMD.m, todayYMD.d);
    const dateChanged = todayKey !== this._lastRenderedYMDKey;
    const lockedNow = this._isShabbatLocked(now, tz);
    if (dateChanged || lockedNow !== this._lastShabbatLocked) {
      if (lockedNow !== this._lastShabbatLocked) {
        this._userScrolled = false;
      }
      this._renderAll(!this._userScrolled);
      if (dateChanged && this._hass) {
        this._loadRangeAndRender(0, Math.max(14, this._daysLoaded + 1), !this._userScrolled);
      }
      return;
    }

    const rows = Array.from(this.shadowRoot.querySelectorAll(".zman-row"));
    if (!rows.length) return;
    const isHe = this._config.language !== "en";
    let foundNext = false;
    let nextChanged = false;
    for (const row of rows) {
      const ts = Number(row.getAttribute("data-ts"));
      const wasNext = row.classList.contains("is-next");
      row.classList.remove("is-passed", "is-next", "is-future");
      const oldCd = row.querySelector(".zman-countdown");
      if (ts <= now) {
        row.classList.add("is-passed");
        if (oldCd) oldCd.remove();
      } else if (!foundNext) {
        row.classList.add("is-next");
        foundNext = true;
        if (!wasNext) nextChanged = true;
        if (this._config.show_countdown) {
          const cdText = this._formatCountdown(ts - now, isHe);
          if (oldCd) oldCd.textContent = cdText;
          else {
            const grp = row.querySelector(".zman-left-group");
            if (grp && cdText) {
              const span = document.createElement("span");
              span.className = "zman-countdown";
              span.textContent = cdText;
              grp.appendChild(span);
            }
          }
        } else if (oldCd) oldCd.remove();
      } else {
        row.classList.add("is-future");
        if (oldCd) oldCd.remove();
      }
    }
    if (nextChanged && !this._userScrolled) this._snapToPinned(true);
  }
}

class ZmanimCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = null;
  }

  setConfig(config) {
    this._config = { ...ZmanimCard.getStubConfig(), ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
  }

  _emit(newConfig) {
    this._config = newConfig;
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: newConfig }, bubbles: true, composed: true }));
  }

  _render() {
    if (!this.shadowRoot) return;
    const cfg = this._config;
    const selected = new Set(Array.isArray(cfg.zmanim) ? cfg.zmanim : []);

    this.shadowRoot.innerHTML = `
      <style>
        .editor { display: flex; flex-direction: column; gap: 14px; padding: 8px 0; font-family: inherit; }
        .row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        label.field { display: flex; flex-direction: column; gap: 4px; font-size: 13px; font-weight: 500; }
        input[type="text"], input[type="number"], select {
          padding: 8px 10px; border-radius: 8px; border: 1px solid var(--divider-color, #444);
          background: var(--card-background-color, #1e1e1e); color: var(--primary-text-color, #fff); font-size: 14px;
        }
        .toggles { display: flex; flex-wrap: wrap; gap: 14px; }
        .toggle { display: flex; align-items: center; gap: 6px; font-size: 13px; cursor: pointer; }
        .section-title { font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; opacity: 0.75; margin-top: 4px; }
        .zmanim-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; }
        .zman-check { display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-radius: 8px; border: 1px solid var(--divider-color, rgba(255,255,255,0.12)); font-size: 13px; cursor: pointer; }
      </style>
      <div class="editor">
        <div class="row">
          <label class="field">Title (optional)<input type="text" id="f_title" value="${escapeHtml(cfg.title ?? "")}" placeholder="Zmanim" /></label>
          <label class="field">Language
            <select id="f_language">
              <option value="he" ${cfg.language === "he" ? "selected" : ""}>Hebrew (עברית)</option>
              <option value="en" ${cfg.language === "en" ? "selected" : ""}>English</option>
              <option value="both" ${cfg.language === "both" ? "selected" : ""}>Both (עברית · English)</option>
            </select>
          </label>
        </div>
        <div class="row">
          <label class="field">Upcoming Zman Position (from top)<input type="number" id="f_highlight_position" min="1" max="10" value="${escapeHtml(cfg.highlight_position ?? 3)}" /></label>
          <label class="field">Visible Rows<input type="number" id="f_visible_rows" min="4" max="20" value="${escapeHtml(cfg.visible_rows ?? 10)}" /></label>
        </div>
        <div class="row">
          <label class="field">Time Format
            <select id="f_time_format">
              <option value="12h" ${cfg.time_format === "12h" ? "selected" : ""}>12-hour (6:35 AM)</option>
              <option value="24h" ${cfg.time_format === "24h" ? "selected" : ""}>24-hour (06:35)</option>
            </select>
          </label>
          <label class="field">Appearance
            <select id="f_appearance">
              <option value="glass" ${cfg.appearance === "glass" ? "selected" : ""}>Dark Glass (Blurred)</option>
              <option value="card" ${cfg.appearance === "card" ? "selected" : ""}>Home Assistant Theme Card</option>
              <option value="transparent" ${cfg.appearance === "transparent" ? "selected" : ""}>Transparent</option>
            </select>
          </label>
        </div>
        <div class="row">
          <label class="field">Auto-Reset Scroll (seconds, 0 = off)<input type="number" id="f_auto_reset_seconds" min="0" max="600" value="${escapeHtml(cfg.auto_reset_seconds ?? 30)}" /></label>
          <label class="field">Highlight Color (optional hex)<input type="text" id="f_highlight_color" value="${escapeHtml(cfg.highlight_color ?? "")}" placeholder="Default (#ffd54f)" /></label>
        </div>
        <div class="row">
          <label class="field">Sunrise & Sunset Source
            <select id="f_sunrise_sunset_source">
              <option value="zmanim_forecast" ${(cfg.sunrise_sunset_source ?? "zmanim_forecast") === "zmanim_forecast" ? "selected" : ""}>Zmanim Forecast (Default)</option>
              <option value="chaitables_visible" ${cfg.sunrise_sunset_source === "chaitables_visible" ? "selected" : ""}>ChaiTables — Visible Sunrise / Sunset</option>
              <option value="chaitables_mishor" ${cfg.sunrise_sunset_source === "chaitables_mishor" ? "selected" : ""}>ChaiTables — Mishor (Sea-Level)</option>
              <option value="chaitables_astronomical" ${cfg.sunrise_sunset_source === "chaitables_astronomical" ? "selected" : ""}>ChaiTables — Astronomical</option>
            </select>
          </label>
          <div></div>
        </div>
        <div class="toggles">
          <label class="toggle"><input type="checkbox" id="f_show_header" ${cfg.show_header !== false ? "checked" : ""} />Show Hebrew Date Header</label>
          <label class="toggle"><input type="checkbox" id="f_show_jump_controls" ${cfg.show_jump_controls !== false ? "checked" : ""} />Show Quick Jump Buttons</label>
          <label class="toggle"><input type="checkbox" id="f_show_countdown" ${cfg.show_countdown !== false ? "checked" : ""} />Show Countdown</label>
          <label class="toggle"><input type="checkbox" id="f_show_seconds" ${cfg.show_seconds === true ? "checked" : ""} />Show Seconds</label>
          <label class="toggle"><input type="checkbox" id="f_shabbat_lock" ${cfg.shabbat_lock !== false ? "checked" : ""} />Lock Scrolling on Shabbat & Yom Tov</label>
          <label class="toggle"><input type="checkbox" id="f_fill_height" ${cfg.fill_height === true ? "checked" : ""} />Fill Container Height</label>
        </div>
        <div class="section-title">Zmanim to Include</div>
        <div class="zmanim-grid">
          ${ZMANIM_CATALOG.map((z) => `<label class="zman-check"><input type="checkbox" class="zman-cb" data-key="${escapeHtml(z.key)}" ${selected.has(z.key) ? "checked" : ""} /><span>${escapeHtml(z.he)} — ${escapeHtml(z.en)}</span></label>`).join("")}
        </div>
      </div>
    `;

    const bindVal = (id, key, parser = (v) => v) => {
      const el = this.shadowRoot.getElementById(id);
      if (!el) return;
      el.addEventListener("change", () => {
        const val = parser(el.value);
        const next = { ...this._config };
        if (val === "" || val === null || Number.isNaN(val)) delete next[key];
        else next[key] = val;
        this._emit(next);
      });
    };
    bindVal("f_title", "title");
    bindVal("f_language", "language");
    bindVal("f_highlight_position", "highlight_position", (v) => parseInt(v, 10));
    bindVal("f_visible_rows", "visible_rows", (v) => parseInt(v, 10));
    bindVal("f_time_format", "time_format");
    bindVal("f_appearance", "appearance");
    bindVal("f_auto_reset_seconds", "auto_reset_seconds", (v) => parseInt(v, 10));
    bindVal("f_highlight_color", "highlight_color");
    bindVal("f_sunrise_sunset_source", "sunrise_sunset_source");

    const bindCheck = (id, key) => {
      const el = this.shadowRoot.getElementById(id);
      if (!el) return;
      el.addEventListener("change", () => this._emit({ ...this._config, [key]: el.checked }));
    };
    bindCheck("f_show_header", "show_header");
    bindCheck("f_show_jump_controls", "show_jump_controls");
    bindCheck("f_show_countdown", "show_countdown");
    bindCheck("f_show_seconds", "show_seconds");
    bindCheck("f_shabbat_lock", "shabbat_lock");
    bindCheck("f_fill_height", "fill_height");

    this.shadowRoot.querySelectorAll(".zman-cb").forEach((cb) => {
      cb.addEventListener("change", () => {
        const checkedKeys = [];
        this.shadowRoot.querySelectorAll(".zman-cb").forEach((box) => {
          if (box.checked) checkedKeys.push(box.getAttribute("data-key"));
        });
        this._emit({ ...this._config, zmanim: checkedKeys });
      });
    });
  }
}

customElements.define("zmanim-card", ZmanimCard);
customElements.define("zmanim-card-editor", ZmanimCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "zmanim-card",
  name: "Zmanim Card",
  description: "Endless-scroll Halachic times & Hebrew calendar card powered by HA's hdate engine.",
  preview: true,
});

console.info(`%c ZMANIM-CARD %c v${CARD_VERSION} `, "color:#111;background:#ffd54f;font-weight:700", "color:#ffd54f;background:#1e293b");
