"""Config flow for Zmanim Forecast."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlowWithReload,
)
from homeassistant.core import callback

from .const import CONF_INCLUDE_CARD, DOMAIN

CHAITABLES_URL = "https://my.home-assistant.io/redirect/hacs_repository/?owner=binyaminyblatt&repository=ha-chaitables&category=integration"


class ZmanimForecastConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle a config flow for Zmanim Forecast."""

    VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(
        config_entry: ConfigEntry,
    ) -> ZmanimForecastOptionsFlowHandler:
        """Get the options flow for this handler."""
        return ZmanimForecastOptionsFlowHandler()

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Create the single service entry."""
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        if user_input is not None:
            include_card = bool(user_input.get(CONF_INCLUDE_CARD, False))
            return self.async_create_entry(
                title="Zmanim Forecast",
                data={},
                options={CONF_INCLUDE_CARD: include_card},
            )
        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema(
                {
                    vol.Optional(CONF_INCLUDE_CARD, default=False): bool,
                }
            ),
            description_placeholders={"chaitables_url": CHAITABLES_URL},
        )


class ZmanimForecastOptionsFlowHandler(OptionsFlowWithReload):
    """Handle Zmanim Forecast options."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        """Manage Zmanim Forecast options."""
        if user_input is not None:
            return self.async_create_entry(
                data={CONF_INCLUDE_CARD: bool(user_input.get(CONF_INCLUDE_CARD, False))}
            )

        current = bool(
            self.config_entry.options.get(
                CONF_INCLUDE_CARD,
                self.config_entry.data.get(CONF_INCLUDE_CARD, False),
            )
        )
        return self.async_show_form(
            step_id="init",
            data_schema=vol.Schema(
                {
                    vol.Optional(CONF_INCLUDE_CARD, default=current): bool,
                }
            ),
            description_placeholders={"chaitables_url": CHAITABLES_URL},
        )
