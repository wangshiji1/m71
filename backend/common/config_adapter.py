from typing import Dict, Any, Tuple
from abc import ABC, abstractmethod
import logging

logger = logging.getLogger(__name__)


class ConfigAdapter(ABC):
    @abstractmethod
    def adapt(self, config: Dict[str, Any]) -> Dict[str, Any]:
        pass

    @abstractmethod
    def validate(self, config: Dict[str, Any]) -> Tuple[bool, str]:
        pass


class V10Adapter(ConfigAdapter):
    def adapt(self, config: Dict[str, Any]) -> Dict[str, Any]:
        adapted = {}
        
        if "sampling_interval" in config:
            adapted["interval"] = config["sampling_interval"]
        
        if "upload_interval" in config:
            adapted["upload"] = config["upload_interval"]
        
        if "alert_thresholds" in config:
            adapted["thresholds"] = config["alert_thresholds"]
        
        if "pressure_unit" in config:
            adapted["p_unit"] = config["pressure_unit"]
        
        adapted["v"] = "1.0"
        return adapted

    def validate(self, config: Dict[str, Any]) -> Tuple[bool, str]:
        if "sampling_interval" in config:
            if not isinstance(config["sampling_interval"], (int, float)):
                return False, "sampling_interval 必须是数字"
            if config["sampling_interval"] < 1 or config["sampling_interval"] > 3600:
                return False, "sampling_interval 范围必须在 1-3600 秒之间"
        
        return True, "OK"


class V11Adapter(ConfigAdapter):
    def adapt(self, config: Dict[str, Any]) -> Dict[str, Any]:
        adapted = config.copy()
        
        if "sampling_interval" in config:
            adapted["sample_rate"] = config["sampling_interval"]
            del adapted["sampling_interval"]
        
        if "upload_interval" in config:
            adapted["report_rate"] = config["upload_interval"]
            del adapted["upload_interval"]
        
        adapted["protocol_ver"] = "1.1"
        return adapted

    def validate(self, config: Dict[str, Any]) -> Tuple[bool, str]:
        return True, "OK"


class V20Adapter(ConfigAdapter):
    def adapt(self, config: Dict[str, Any]) -> Dict[str, Any]:
        return config

    def validate(self, config: Dict[str, Any]) -> Tuple[bool, str]:
        return True, "OK"


class LegacyAdapter(ConfigAdapter):
    def adapt(self, config: Dict[str, Any]) -> Dict[str, Any]:
        adapted = {}
        
        param_map = {
            "sampling_interval": "S",
            "upload_interval": "U",
            "pressure_low_warning": "PLW",
            "pressure_high_warning": "PHW",
            "pressure_low_alarm": "PLA",
            "pressure_high_alarm": "PHA",
            "flow_high_warning": "FHW",
            "flow_high_alarm": "FHA",
        }
        
        for key, value in config.items():
            if key in param_map:
                adapted[param_map[key]] = str(value)
        
        return adapted

    def validate(self, config: Dict[str, Any]) -> Tuple[bool, str]:
        allowed_params = {
            "sampling_interval",
            "upload_interval",
            "pressure_low_warning",
            "pressure_high_warning",
            "pressure_low_alarm",
            "pressure_high_alarm",
            "flow_high_warning",
            "flow_high_alarm",
        }
        
        for key in config.keys():
            if key not in allowed_params:
                logger.warning(f"老旧终端不支持参数: {key}，将被忽略")
        
        return True, "OK"


class ConfigAdapterFactory:
    _adapters = {
        "v1.0": V10Adapter(),
        "v1.1": V11Adapter(),
        "v2.0": V20Adapter(),
        "legacy": LegacyAdapter(),
        "v0.9": LegacyAdapter(),
        "v0.8": LegacyAdapter(),
    }

    @classmethod
    def get_adapter(cls, protocol_version: str) -> ConfigAdapter:
        adapter = cls._adapters.get(protocol_version.lower())
        if adapter is None:
            logger.warning(f"未知协议版本 {protocol_version}，使用默认适配器")
            return cls._adapters["v1.0"]
        return adapter

    @classmethod
    def adapt_config(cls, protocol_version: str, config: Dict[str, Any]) -> Dict[str, Any]:
        adapter = cls.get_adapter(protocol_version)
        return adapter.adapt(config)

    @classmethod
    def validate_config(cls, protocol_version: str, config: Dict[str, Any]) -> Tuple[bool, str]:
        adapter = cls.get_adapter(protocol_version)
        return adapter.validate(config)


def get_supported_parameters(protocol_version: str) -> list:
    param_support = {
        "legacy": [
            "sampling_interval",
            "upload_interval",
            "pressure_low_warning",
            "pressure_high_warning",
            "pressure_low_alarm",
            "pressure_high_alarm",
            "flow_high_warning",
            "flow_high_alarm",
        ],
        "v1.0": [
            "sampling_interval",
            "upload_interval",
            "alert_thresholds",
            "pressure_unit",
        ],
        "v1.1": [
            "sampling_interval",
            "upload_interval",
            "alert_thresholds",
            "data_format",
        ],
        "v2.0": [
            "sampling_interval",
            "upload_interval",
            "alert_thresholds",
            "data_format",
            "compression",
            "encryption",
        ],
    }
    
    return param_support.get(protocol_version.lower(), param_support["v1.0"])
