from datetime import datetime, timedelta
from typing import Optional
from jose import JWTError, jwt
from passlib.context import CryptContext
from .config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt


def check_data_validity(data: dict) -> tuple[bool, str]:
    if "pressure" in data and data["pressure"] is not None:
        if data["pressure"] < -0.1 or data["pressure"] > 10:
            return False, f"压力值异常: {data['pressure']}"
    
    if "flow_rate" in data and data["flow_rate"] is not None:
        if data["flow_rate"] < 0 or data["flow_rate"] > 10000:
            return False, f"流量值异常: {data['flow_rate']}"
    
    if "temperature" in data and data["temperature"] is not None:
        if data["temperature"] < -50 or data["temperature"] > 150:
            return False, f"温度值异常: {data['temperature']}"
    
    return True, "正常"


class DataFilter:
    def __init__(self, window_size: int = 5):
        self.window_size = window_size
        self.data_history = {}

    def filter(self, device_code: str, parameter: str, value: float) -> float:
        key = f"{device_code}_{parameter}"
        if key not in self.data_history:
            self.data_history[key] = []
        
        self.data_history[key].append(value)
        if len(self.data_history[key]) > self.window_size:
            self.data_history[key].pop(0)
        
        return self._savgol_filter(self.data_history[key])

    def _savgol_filter(self, data: list) -> float:
        if len(data) < 3:
            return data[-1]
        
        return sum(data) / len(data)


data_filter = DataFilter()
