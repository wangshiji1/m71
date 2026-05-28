from fastapi import HTTPException, status


class DeviceNotFound(HTTPException):
    def __init__(self, device_code: str):
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"设备 {device_code} 不存在"
        )


class AreaNotFound(HTTPException):
    def __init__(self, area_id: int):
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"区域 {area_id} 不存在"
        )


class PipelineNotFound(HTTPException):
    def __init__(self, pipeline_id: int):
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"管线 {pipeline_id} 不存在"
        )


class AlertNotFound(HTTPException):
    def __init__(self, alert_id: int):
        super().__init__(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"告警 {alert_id} 不存在"
        )


class InvalidData(HTTPException):
    def __init__(self, message: str):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"数据无效: {message}"
        )


class DuplicateDeviceCode(HTTPException):
    def __init__(self, device_code: str):
        super().__init__(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"设备编码 {device_code} 已存在"
        )


class Unauthorized(HTTPException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="用户名或密码错误",
            headers={"WWW-Authenticate": "Bearer"},
        )


class CredentialsException(HTTPException):
    def __init__(self):
        super().__init__(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="无法验证凭据",
            headers={"WWW-Authenticate": "Bearer"},
        )
