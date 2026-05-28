from typing import Dict, List, Tuple, Optional
from datetime import datetime, timedelta
from collections import deque
import logging
import math

from common.influxdb_client import influxdb_manager
from common.redis_client import redis_manager

logger = logging.getLogger(__name__)


class LeakRiskAnalyzer:
    def __init__(self):
        self.pressure_history = {}
        self.flow_history = {}
        self.max_history = 60
        self.risk_cache = {}

    def _update_history(self, device_code: str, pressure: float, flow_rate: float):
        if device_code not in self.pressure_history:
            self.pressure_history[device_code] = deque(maxlen=self.max_history)
            self.flow_history[device_code] = deque(maxlen=self.max_history)

        self.pressure_history[device_code].append({
            'value': pressure,
            'timestamp': datetime.now()
        })
        self.flow_history[device_code].append({
            'value': flow_rate,
            'timestamp': datetime.now()
        })

    def _calculate_trend(self, history: deque) -> Tuple[float, float]:
        if len(history) < 5:
            return 0, 0

        values = [h['value'] for h in history if h['value'] is not None]
        if len(values) < 5:
            return 0, 0

        n = len(values)
        x_mean = sum(range(n)) / n
        y_mean = sum(values) / n

        numerator = sum((i - x_mean) * (values[i] - y_mean) for i in range(n))
        denominator = sum((i - x_mean) ** 2 for i in range(n))

        if denominator == 0:
            return 0, y_mean

        slope = numerator / denominator
        return slope, y_mean

    def _calculate_volatility(self, history: deque) -> float:
        if len(history) < 3:
            return 0

        values = [h['value'] for h in history if h['value'] is not None]
        if len(values) < 3:
            return 0

        mean = sum(values) / len(values)
        variance = sum((v - mean) ** 2 for v in values) / len(values)
        return math.sqrt(variance) / mean if mean != 0 else 0

    def _detect_pressure_drop(self, device_code: str, current_pressure: float) -> float:
        if device_code not in self.pressure_history:
            return 0

        history = self.pressure_history[device_code]
        if len(history) < 10:
            return 0

        recent_values = [h['value'] for h in list(history)[-10:] if h['value'] is not None]
        if len(recent_values) < 8:
            return 0

        avg_recent = sum(recent_values[:5]) / 5
        current_avg = sum(recent_values[-3:]) / 3

        if avg_recent > 0:
            drop_rate = (avg_recent - current_avg) / avg_recent
            return max(0, drop_rate)
        return 0

    def _detect_flow_increase(self, device_code: str, current_flow: float) -> float:
        if device_code not in self.flow_history:
            return 0

        history = self.flow_history[device_code]
        if len(history) < 10:
            return 0

        recent_values = [h['value'] for h in list(history)[-10:] if h['value'] is not None]
        if len(recent_values) < 8:
            return 0

        avg_recent = sum(recent_values[:5]) / 5
        current_avg = sum(recent_values[-3:]) / 3

        if avg_recent > 0:
            increase_rate = (current_avg - avg_recent) / avg_recent
            return max(0, increase_rate)
        return 0 if current_flow == 0 else min(1, current_flow / 100)

    def _calculate_negative_pressure_wave(self, device_code: str) -> float:
        if device_code not in self.pressure_history:
            return 0

        history = self.pressure_history[device_code]
        if len(history) < 15:
            return 0

        values = [h['value'] for h in list(history)[-15:] if h['value'] is not None]
        if len(values) < 12:
            return 0

        max_val = max(values)
        min_val = min(values)
        if max_val == min_val:
            return 0

        drop_magnitude = (max_val - min_val) / max_val

        min_index = values.index(min_val)
        if min_index < 3 or min_index > len(values) - 3:
            return drop_magnitude * 0.5

        left_slope = (values[min_index] - values[min_index - 3]) / 3
        right_slope = (values[min_index + 3] - values[min_index]) / 3

        if left_slope < 0 and right_slope > 0:
            return drop_magnitude * 1.5

        return drop_magnitude

    def analyze_leak_risk(self, device_code: str, pressure: float, flow_rate: float) -> Dict:
        self._update_history(device_code, pressure, flow_rate)

        pressure_drop = self._detect_pressure_drop(device_code, pressure)
        flow_increase = self._detect_flow_increase(device_code, flow_rate)
        pressure_trend, _ = self._calculate_trend(self.pressure_history.get(device_code, deque()))
        flow_trend, _ = self._calculate_trend(self.flow_history.get(device_code, deque()))
        pressure_volatility = self._calculate_volatility(self.pressure_history.get(device_code, deque()))
        negative_wave = self._calculate_negative_pressure_wave(device_code)

        risk_score = 0
        risk_factors = []

        if pressure_drop > 0.05:
            score = min(pressure_drop * 3, 0.3)
            risk_score += score
            risk_factors.append({
                'type': 'pressure_drop',
                'description': f'压力下降 {pressure_drop*100:.1f}%',
                'score': score
            })

        if flow_increase > 0.1:
            score = min(flow_increase * 1.5, 0.3)
            risk_score += score
            risk_factors.append({
                'type': 'flow_increase',
                'description': f'流量上升 {flow_increase*100:.1f}%',
                'score': score
            })

        if pressure_trend < -0.001:
            score = min(abs(pressure_trend) * 100, 0.2)
            risk_score += score
            risk_factors.append({
                'type': 'pressure_trend',
                'description': f'压力持续下降趋势',
                'score': score
            })

        if flow_trend > 0.01:
            score = min(flow_trend * 5, 0.2)
            risk_score += score
            risk_factors.append({
                'type': 'flow_trend',
                'description': f'流量持续上升趋势',
                'score': score
            })

        if pressure_volatility > 0.1:
            score = min(pressure_volatility, 0.15)
            risk_score += score
            risk_factors.append({
                'type': 'pressure_volatility',
                'description': f'压力波动异常 {pressure_volatility*100:.1f}%',
                'score': score
            })

        if negative_wave > 0.1:
            score = min(negative_wave * 2, 0.25)
            risk_score += score
            risk_factors.append({
                'type': 'negative_wave',
                'description': f'检测到负压波特征',
                'score': score
            })

        if pressure_drop > 0.05 and flow_increase > 0.1:
            score = 0.2
            risk_score += score
            risk_factors.append({
                'type': 'combined_pattern',
                'description': '压力下降伴随流量上升 - 典型泄漏特征',
                'score': score
            })

        risk_level = 'low'
        if risk_score >= 0.7:
            risk_level = 'critical'
        elif risk_score >= 0.4:
            risk_level = 'high'
        elif risk_score >= 0.2:
            risk_level = 'medium'

        result = {
            'device_code': device_code,
            'risk_score': round(risk_score, 3),
            'risk_level': risk_level,
            'risk_factors': risk_factors,
            'analysis_time': datetime.now().isoformat(),
            'metrics': {
                'pressure_drop': round(pressure_drop, 4),
                'flow_increase': round(flow_increase, 4),
                'pressure_trend': round(pressure_trend, 6),
                'flow_trend': round(flow_trend, 6),
                'pressure_volatility': round(pressure_volatility, 4),
                'negative_wave': round(negative_wave, 4)
            }
        }

        self.risk_cache[device_code] = result
        return result

    def get_risk_level(self, device_code: str) -> Optional[Dict]:
        return self.risk_cache.get(device_code)


leak_analyzer = LeakRiskAnalyzer()
