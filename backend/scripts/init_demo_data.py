import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from common.database import get_db
from common.models import Area, Pipeline, Device, AlertRule
from common.utils import get_password_hash


def init_demo_data():
    db = next(get_db())
    try:
        print("正在初始化演示数据...")

        admin_user = db.query(Device).filter(Device.device_code == "admin").first()

        areas_data = [
            {"name": "东区", "description": "东部工业园区", "location": "城市东部工业区"},
            {"name": "西区", "description": "西部商业中心", "location": "城市西部商业区"},
            {"name": "南区", "description": "南部居民生活区", "location": "城市南部住宅区"},
            {"name": "北区", "description": "北部化工园区", "location": "城市北部化工区"}
        ]

        areas = []
        for area_data in areas_data:
            area = db.query(Area).filter(Area.name == area_data["name"]).first()
            if not area:
                area = Area(**area_data)
                db.add(area)
                db.commit()
                db.refresh(area)
            areas.append(area)
            print(f"区域: {area.name}")

        pipelines_data = [
            {"name": "东干线", "area_id": areas[0].id, "diameter": 500, "length": 15.5, "material": "PE"},
            {"name": "东支线A", "area_id": areas[0].id, "diameter": 300, "length": 8.2, "material": "PE"},
            {"name": "西干线", "area_id": areas[1].id, "diameter": 400, "length": 12.0, "material": "钢"},
            {"name": "南干线", "area_id": areas[2].id, "diameter": 350, "length": 10.5, "material": "PE"},
            {"name": "北干线", "area_id": areas[3].id, "diameter": 600, "length": 20.0, "material": "钢"}
        ]

        pipelines = []
        for pipe_data in pipelines_data:
            pipe = db.query(Pipeline).filter(Pipeline.name == pipe_data["name"]).first()
            if not pipe:
                pipe = Pipeline(**pipe_data)
                db.add(pipe)
                db.commit()
                db.refresh(pipe)
            pipelines.append(pipe)
            print(f"管线: {pipe.name}")

        device_types = ["pressure_gauge", "flow_meter", "temperature_sensor", "multi_sensor"]
        device_names = [
            "东干线首端监测站",
            "东干线末端监测站",
            "东支A压力监测点",
            "东支A流量监测点",
            "西干线1号监测站",
            "西干线2号监测站",
            "西干线调压站",
            "南干线压力监测站",
            "南干线流量监测站",
            "北干线首站",
            "北干线中间站",
            "北干线末站"
        ]

        for i, name in enumerate(device_names):
            device_code = f"DEV{i+1:04d}"
            device = db.query(Device).filter(Device.device_code == device_code).first()
            
            area_idx = min(i // 3, 3)
            pipe_idx = min(i // 2, 4)
            
            if not device:
                device = Device(
                    device_code=device_code,
                    name=name,
                    device_type=device_types[i % len(device_types)],
                    area_id=areas[area_idx].id,
                    pipeline_id=pipelines[pipe_idx].id,
                    location=f"{name}位置",
                    longitude=116.0 + i * 0.1,
                    latitude=39.0 + i * 0.05,
                    status="active"
                )
                db.add(device)
                db.commit()
                db.refresh(device)
                print(f"设备: {device_code} - {name}")

                pressure_rule = AlertRule(
                    device_id=device.id,
                    parameter="pressure",
                    warning_low=0.15,
                    warning_high=0.6,
                    alarm_low=0.1,
                    alarm_high=0.8,
                    enabled=True
                )
                db.add(pressure_rule)
                
                flow_rule = AlertRule(
                    device_id=device.id,
                    parameter="flow_rate",
                    warning_high=80,
                    alarm_high=100,
                    enabled=True
                )
                db.add(flow_rule)
                
                temp_rule = AlertRule(
                    device_id=device.id,
                    parameter="temperature",
                    warning_low=5,
                    warning_high=45,
                    alarm_low=0,
                    alarm_high=60,
                    enabled=True
                )
                db.add(temp_rule)
                
                db.commit()
                print(f"  - 已添加告警规则")

        print("\n演示数据初始化完成!")
        print(f"默认账号: admin / admin123")

    except Exception as e:
        print(f"初始化失败: {e}")
        db.rollback()
    finally:
        db.close()


if __name__ == "__main__":
    init_demo_data()
