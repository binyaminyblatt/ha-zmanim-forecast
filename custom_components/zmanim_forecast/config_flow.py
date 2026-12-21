"""Config flow for Zmanim Forecast."""

from __future__ import annotations

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult

from .const import DOMAIN


class ZmanimForecastConfigFlow(ConfigFlow, domain=DOMAIN):
    """Handle a config flow for Zmanim Forecast."""

    VERSION = 1

    async def async_step_user(self, user_input=None) -> ConfigFlowResult:
        """Create the single service entry."""
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")
        if user_input is not None:
            return self.async_create_entry(title="Zmanim Forecast", data={})
        return self.async_show_form(step_id="user")
