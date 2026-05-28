import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

import asyncio
import json
import random
from datetime import datetime, timedelta
from typing import Dict, List
import logging

from common.database import get_db
from common.models import Device, Alert
from common.influxdb_client import influxdb_manager
from common.redis_client import redis_manager
from common.config import settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


class DataCollectorService:
    def __init__(self):
        self.running = False
        self.simulated_devices = []
        self.heartbeat_timeout = 300

    async def initialize(self):
        db = next(get_db())
        try:
            devices = db.query(Device).all()
            self.simulated_devices = [d.device_code for d in devices]
            logger.info(f"已加载 {len(self.simulated_devices)} 个设备")
        finally:
            db.close()

    async def simulate_sensor_data(self):
        """模拟现场采集终端数据"""
        db = next(get_db())
        try:
            devices = db.query(Device).filter(Device.status == "active").all()
            
            for device in devices:
                pressure_base = random.uniform(0.2, 0.8)
                flow_base = random.uniform(10, 100)
                temp_base = random.uniform(15, 35)
                
                pressure = pressure_base + random.uniform(-0.05, 0.05)
                flow_rate = flow_base + random.uniform(-5, 5)
                temperature = temp_base + random.uniform(-2, 2)
                
                if random.random() < 0.02:
                    pressure = pressure * random.choice([0.5, 1.5])
                
                data = {
                    "device_code": device.device_code,
                    "pressure": round(pressure, 4),
                    "flow_rate": round(flow_rate, 2),
                    "cumulative_flow": round(random.uniform(1000, 10000), 2),
                    "temperature": round(temperature, 2),
                    "battery_voltage": round(random.uniform(3.0, 3.7), 2),
                    "timestamp": datetime.now().isoformat()
                }
                
                tags = {
                    "device_code": device.device_code,
                    "area_id": str(device.area_id) if device.area_id else "unknown",
                    "pipeline_id": str(device.pipeline_id) if device.pipeline_id else "unknown"
                }
                
                fields = {k: v for k, v in data.items() if k != "device_code" and k != "timestamp"}
                
                influxdb_manager.write_point(
                    measurement="sensor_data",
                    tags=tags,
                    fields=fields
                )
                
                cache_data = {
                    "device_code": device.device_code,
                    "device_name": device.name,
                    **fields,
                    "timestamp": datetime.now().isoformat()
                }
                await redis_manager.set(f"realtime:{device.device_code}", cache_data, expire=300)
                await redis_manager.publish("sensor_data", cache_data)
                
                device.last_heartbeat = datetime.now()
                device.is_online = True
                db.commit()
                
                logger.debug(f"设备 {device.device_code}: P={pressure}, Q={flow_rate}, T={temperature}")
                
        except Exception as e:
            logger.error(f"模拟数据采集失败: {e}")
        finally:
            db.close()

    async def check_device_heartbeat(self):
        """检查设备在线状态"""
        db = next(get_db())
        try:
            timeout_threshold = datetime.now() - timedelta(seconds=self.heartbeat_timeout)
            offline_devices = db.query(Device).filter(
                Device.last_heartbeat < timeout_threshold
            ).all()
            
            for device in offline_devices:
                if device.is_online:
                    device.is_online = False
                    logger.warning(f"设备 {device.device_code} 已离线")
                    
                    existing_alert = db.query(Alert).filter(
                        Alert.device_id == device.id,
                        Alert.alert_type == "offline",
                        Alert.status == "active"
                    ).first()
                    
                    if not existing_alert:
                        alert = Alert(
                            device_id=device.id,
                            alert_type="offline",
                            level="warning",
                            parameter="heartbeat",
                            value=0,
                            threshold=1,
                            message=f"设备 {device.name} 离线",
                            status="active"
                        )
                        db.add(alert)
                        await redis_manager.publish("alerts", {
                            "device_code": device.device_code,
                            "alert_type": "offline",
                            "message": alert.message
                        })
            
            db.commit()
        except Exception as e:
            logger.error(f"心跳检查失败: {e}")
        finally:
            db.close()

    async def subscribe_data_channel(self):
        """订阅实时数据频道"""
        pubsub = redis_manager.redis.pubsub()
        await pubsub.subscribe("sensor_data")
        
        logger.info("订阅传感器数据频道")
        async for message in pubsub.listen():
            if message["type"] == "message":
                try:
                    data = json.loads(message["data"])
                    logger.debug(f"收到数据: {data['device_code']}")
                except Exception as e:
                    logger.error(f"处理消息失败: {e}")

    async def run(self):
        """运行数据采集服务"""
        self.running = True
        logger.info("启动数据采集服务...")
        
        await self.initialize()
        
        tasks = [
            self._run_periodic_task(self.simulate_sensor_data, interval=2),
            self._run_periodic_task(self.check_device_heartbeat, interval=60),
            self.subscribe_data_channel()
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
    service = DataCollectorService()
    try:
        await service.run()
    except KeyboardInterrupt:
        logger.info("服务停止中...")
        service.stop()


if __name__ == "__main__":
    asyncio.run(main())
