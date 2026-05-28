import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import asyncio
import json
from datetime import datetime, timedelta
from collections import deque
import logging

from common.database import get_db
from common.models import Device, Alert, AlertRule
from common.redis_client import redis_manager
from common.influxdb_client import influxdb_manager
from common.leak_detection import leak_analyzer

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class AlertDebouncer:
    def __init__(self, window_seconds: int = 10, required_count: int = 3):
        self.window_seconds = window_seconds
        self.required_count = required_count
        self.pending_alerts = {}

    def check_and_trigger(self, device_id: int, parameter: str, level: str) -> bool:
        key = f"{device_id}_{parameter}_{level}"
        now = datetime.now()

        if key not in self.pending_alerts:
            self.pending_alerts[key] = deque()

        self.pending_alerts[key].append(now)

        cutoff_time = now - timedelta(seconds=self.window_seconds)
        while self.pending_alerts[key] and self.pending_alerts[key][0] < cutoff_time:
            self.pending_alerts[key].popleft()

        return len(self.pending_alerts[key]) >= self.required_count

    def clear(self, device_id: int, parameter: str, level: str):
        key = f"{device_id}_{parameter}_{level}"
        if key in self.pending_alerts:
            del self.pending_alerts[key]


class AlertService:
    def __init__(self):
        self.running = False
        self.debouncer = AlertDebouncer(window_seconds=10, required_count=3)
        self.alert_cooldown = {}

    async def check_thresholds(self, device_code: str, data: dict):
        """检查数据是否超限 - 带防抖机制和泄漏风险分析"""
        db = next(get_db())
        try:
            device = db.query(Device).filter(Device.device_code == device_code).first()
            if not device:
                return

            pressure = data.get('pressure')
            flow_rate = data.get('flow_rate')
            if pressure is not None and flow_rate is not None:
                risk_result = leak_analyzer.analyze_leak_risk(device_code, pressure, flow_rate)
                
                if risk_result['risk_level'] in ['high', 'critical']:
                    risk_alert_type = 'leak_risk'
                    risk_level = risk_result['risk_level']
                    
                    existing_risk_alert = db.query(Alert).filter(
                        Alert.device_id == device.id,
                        Alert.alert_type == risk_alert_type,
                        Alert.status == 'active'
                    ).first()
                    
                    if not existing_risk_alert:
                        risk_score = risk_result['risk_score']
                        risk_message = f"检测到管道泄漏风险，风险等级: {risk_level}，风险评分: {risk_score}"
                        risk_factors = ', '.join([f['description'] for f in risk_result['risk_factors']])
                        
                        alert = Alert(
                            device_id=device.id,
                            alert_type=risk_alert_type,
                            level='alarm' if risk_level == 'critical' else 'warning',
                            parameter='leak_risk',
                            value=risk_score,
                            threshold=0.4 if risk_level == 'high' else 0.7,
                            message=f"{risk_message}。风险因素: {risk_factors}",
                            status="active"
                        )
                        db.add(alert)
                        db.commit()
                        db.refresh(alert)
                        
                        await redis_manager.publish("leak_alerts", {
                            **risk_result,
                            "alert_id": alert.id,
                            "device_name": device.name,
                            "device_code": device_code
                        })
                        
                        logger.warning(f"泄漏风险告警: {device_code} - {risk_level}")
                        
                await redis_manager.publish("leak_risk", risk_result)

            rules = db.query(AlertRule).filter(
                AlertRule.device_id == device.id,
                AlertRule.enabled == True
            ).all()

            for rule in rules:
                value = data.get(rule.parameter)
                if value is None:
                    continue

                alert_type = None
                level = None
                threshold = None
                message = None

                if rule.alarm_high is not None and value > rule.alarm_high:
                    alert_type = "over_range"
                    level = "alarm"
                    threshold = rule.alarm_high
                    message = f"{rule.parameter} 严重超限: 当前值 {value} > 阈值 {threshold}"
                elif rule.warning_high is not None and value > rule.warning_high:
                    alert_type = "over_range"
                    level = "warning"
                    threshold = rule.warning_high
                    message = f"{rule.parameter} 超限预警: 当前值 {value} > 阈值 {threshold}"
                elif rule.alarm_low is not None and value < rule.alarm_low:
                    alert_type = "under_range"
                    level = "alarm"
                    threshold = rule.alarm_low
                    message = f"{rule.parameter} 严重过低: 当前值 {value} < 阈值 {threshold}"
                elif rule.warning_low is not None and value < rule.warning_low:
                    alert_type = "under_range"
                    level = "warning"
                    threshold = rule.warning_low
                    message = f"{rule.parameter} 过低预警: 当前值 {value} < 阈值 {threshold}"

                if alert_type and level:
                    cooldown_key = f"{device.id}_{rule.parameter}_{level}"
                    if cooldown_key in self.alert_cooldown:
                        cooldown_end = self.alert_cooldown[cooldown_key]
                        if datetime.now() < cooldown_end:
                            continue

                    should_trigger = self.debouncer.check_and_trigger(
                        device.id, rule.parameter, level
                    )

                    if not should_trigger:
                        logger.debug(f"告警防抖中: {device_code} {rule.parameter} {level}")
                        continue

                    existing_alert = db.query(Alert).filter(
                        Alert.device_id == device.id,
                        Alert.parameter == rule.parameter,
                        Alert.status == "active"
                    ).first()

                    if not existing_alert:
                        alert = Alert(
                            device_id=device.id,
                            alert_type=alert_type,
                            level=level,
                            parameter=rule.parameter,
                            value=value,
                            threshold=threshold,
                            message=message,
                            status="active"
                        )
                        db.add(alert)
                        db.commit()
                        db.refresh(alert)

                        await redis_manager.publish("alerts", {
                            "id": alert.id,
                            "device_code": device_code,
                            "device_name": device.name,
                            "alert_type": alert_type,
                            "level": level,
                            "parameter": rule.parameter,
                            "value": value,
                            "threshold": threshold,
                            "message": message,
                            "timestamp": datetime.now().isoformat()
                        })

                        self.alert_cooldown[cooldown_key] = datetime.now() + timedelta(minutes=5)

                        logger.warning(f"告警触发: {message}")
                    else:
                        if existing_alert.level != level:
                            existing_alert.level = level
                            existing_alert.value = value
                            existing_alert.threshold = threshold
                            existing_alert.message = message
                            db.commit()

                else:
                    self.debouncer.clear(device.id, rule.parameter, "warning")
                    self.debouncer.clear(device.id, rule.parameter, "alarm")

        except Exception as e:
            logger.error(f"阈值检查失败: {e}")
        finally:
            db.close()

    async def auto_resolve_alerts(self):
        """自动恢复已恢复正常的告警 - 带确认机制"""
        db = next(get_db())
        try:
            active_alerts = db.query(Alert).filter(Alert.status == "active").all()
            
            for alert in active_alerts:
                if alert.alert_type in ["offline"]:
                    continue

                device = db.query(Device).filter(Device.id == alert.device_id).first()
                if not device:
                    continue

                flux_query = f'''
                from(bucket: "{influxdb_manager.bucket}")
                    |> range(start: -2m)
                    |> filter(fn: (r) => r._measurement == "sensor_data")
                    |> filter(fn: (r) => r.device_code == "{device.device_code}")
                    |> filter(fn: (r) => r._field == "{alert.parameter}")
                    |> sort(columns: ["_time"], desc: true)
                    |> limit(n: 5)
                '''
                
                try:
                    result = influxdb_manager.query(flux_query)
                    values = []
                    for table in result:
                        for record in table.records:
                            values.append(record.get_value())
                    
                    if len(values) >= 3:
                        rule = db.query(AlertRule).filter(
                            AlertRule.device_id == device.id,
                            AlertRule.parameter == alert.parameter
                        ).first()
                        
                        if rule:
                            all_normal = True
                            for val in values:
                                if val is None:
                                    all_normal = False
                                    break
                                if rule.warning_low is not None and val < rule.warning_low:
                                    all_normal = False
                                    break
                                if rule.warning_high is not None and val > rule.warning_high:
                                    all_normal = False
                                    break
                            
                            if all_normal:
                                alert.status = "resolved"
                                alert.resolved_at = datetime.now()
                                db.commit()
                                logger.info(f"告警自动恢复: {device.device_code} {alert.parameter}")
                
                except Exception as e:
                    logger.debug(f"查询当前值失败: {e}")
                    
        except Exception as e:
            logger.error(f"自动恢复检查失败: {e}")
        finally:
            db.close()

    async def subscribe_data_channel(self):
        """订阅传感器数据频道"""
        pubsub = redis_manager.redis.pubsub()
        await pubsub.subscribe("sensor_data")
        
        logger.info("订阅传感器数据频道用于告警检测")
        async for message in pubsub.listen():
            if message["type"] == "message":
                try:
                    data = json.loads(message["data"])
                    device_code = data.get("device_code")
                    await self.check_thresholds(device_code, data)
                except Exception as e:
                    logger.error(f"处理消息失败: {e}")

    async def run(self):
        """运行告警服务"""
        self.running = True
        logger.info("启动告警服务...")
        logger.info("告警防抖配置: 10秒内连续3次超限才触发告警")
        logger.info("告警冷却配置: 同一告警触发后5分钟内不再重复触发")
        
        tasks = [
            self.subscribe_data_channel(),
            self._run_periodic_task(self.auto_resolve_alerts, interval=60)
        ]
        
        await asyncio.gather(*tasks)

    async def _run_periodic_task(self, coro_func, interval):
        while self.running:
            try:
                await coro_func()
            except Exception as e:
                logger.error(f"定时任务异常: {e}")
            await asyncio.sleep(interval)

    def stop(self):
        self.running = False


async def main():
    service = AlertService()
    try:
        await service.run()
    except KeyboardInterrupt:
        logger.info("服务停止中...")
        service.stop()


if __name__ == "__main__":
    asyncio.run(main())
