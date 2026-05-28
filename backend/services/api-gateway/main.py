import sys
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from datetime import timedelta
from sqlalchemy.orm import Session
from typing import List, Optional
from datetime import datetime

from common.database import get_db, Base, engine
from common.config import settings
from common.utils import verify_password, create_access_token
from common.exceptions import Unauthorized, CredentialsException
from common import models, schemas
from common.models import User as UserModel

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="城市管网监测系统 API",
    description="面向城市管网、厂区燃气输送场景的监测系统API",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")


async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):
    from jose import JWTError, jwt
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise CredentialsException()
        token_data = schemas.TokenData(username=username)
    except JWTError:
        raise CredentialsException()
    user = db.query(UserModel).filter(UserModel.username == token_data.username).first()
    if user is None:
        raise CredentialsException()
    return user


async def get_current_active_user(current_user: schemas.User = Depends(get_current_user)):
    if not current_user.is_active:
        raise HTTPException(status_code=400, detail="用户未激活")
    return current_user


@app.post("/token", response_model=schemas.Token)
async def login_for_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    user = db.query(UserModel).filter(UserModel.username == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise Unauthorized()
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.username}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}


@app.get("/users/me", response_model=schemas.User)
async def read_users_me(current_user: schemas.User = Depends(get_current_active_user)):
    return current_user


from services.api_gateway.routers import areas, pipelines, devices, data, alerts, users, device_config, leak_risk, statistics, work_orders

app.include_router(areas.router, prefix="/api/areas", tags=["区域管理"])
app.include_router(pipelines.router, prefix="/api/pipelines", tags=["管线管理"])
app.include_router(devices.router, prefix="/api/devices", tags=["设备管理"])
app.include_router(data.router, prefix="/api/data", tags=["数据查询"])
app.include_router(alerts.router, prefix="/api/alerts", tags=["告警管理"])
app.include_router(users.router, prefix="/api/users", tags=["用户管理"])
app.include_router(device_config.router, prefix="/api/device-config", tags=["设备配置管理"])
app.include_router(leak_risk.router, prefix="/api/leak-risk", tags=["泄漏风险研判"])
app.include_router(statistics.router, prefix="/api/statistics-report", tags=["统计报表"])
app.include_router(work_orders.router, prefix="/api/work-orders", tags=["运维工单"])


@app.get("/api/statistics", response_model=schemas.StatisticsResponse)
async def get_statistics(
    db: Session = Depends(get_db),
    current_user: schemas.User = Depends(get_current_active_user)
):
    from sqlalchemy import func
    from common.influxdb_client import influxdb_manager
    
    total_devices = db.query(models.Device).count()
    online_devices = db.query(models.Device).filter(models.Device.is_online == True).count()
    offline_devices = total_devices - online_devices
    active_alerts = db.query(models.Alert).filter(models.Alert.status == "active").count()
    
    today = datetime.now().date()
    today_alerts = db.query(models.Alert).filter(
        func.date(models.Alert.created_at) == today
    ).count()
    
    avg_pressure = 0.0
    total_flow = 0.0
    try:
        flux_query = f'''
        from(bucket: "{influxdb_manager.bucket}")
            |> range(start: -1h)
            |> filter(fn: (r) => r._measurement == "sensor_data")
            |> mean()
        '''
        result = influxdb_manager.query(flux_query)
        for table in result:
            for record in table.records:
                if record.get_field() == "pressure":
                    avg_pressure = record.get_value() or 0
                elif record.get_field() == "cumulative_flow":
                    total_flow = record.get_value() or 0
    except Exception:
        pass
    
    return {
        "total_devices": total_devices,
        "online_devices": online_devices,
        "offline_devices": offline_devices,
        "active_alerts": active_alerts,
        "today_alerts": today_alerts,
        "avg_pressure": round(avg_pressure, 2),
        "total_flow": round(total_flow, 2)
    }


@app.get("/")
async def root():
    return {"message": "城市管网监测系统 API", "version": "1.0.0"}


@app.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now().isoformat()}


def init_default_user():
    db = next(get_db())
    user = db.query(UserModel).filter(UserModel.username == "admin").first()
    if not user:
        from common.utils import get_password_hash
        default_user = UserModel(
            username="admin",
            email="admin@pipeline.com",
            full_name="系统管理员",
            hashed_password=get_password_hash("admin123"),
            role="admin",
            is_active=True
        )
        db.add(default_user)
        db.commit()
        db.refresh(default_user)
    db.close()


init_default_user()
