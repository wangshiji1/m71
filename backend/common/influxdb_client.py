from influxdb_client import InfluxDBClient, Point
from influxdb_client.client.write_api import SYNCHRONOUS

from .config import settings


class InfluxDBManager:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance.client = InfluxDBClient(
                url=settings.INFLUXDB_URL,
                token=settings.INFLUXDB_TOKEN,
                org=settings.INFLUXDB_ORG
            )
            cls._instance.write_api = cls._instance.client.write_api(write_options=SYNCHRONOUS)
            cls._instance.query_api = cls._instance.client.query_api()
            cls._instance.delete_api = cls._instance.client.delete_api()
            cls._instance.bucket = settings.INFLUXDB_BUCKET
            cls._instance.org = settings.INFLUXDB_ORG
        return cls._instance

    def write_point(self, measurement: str, tags: dict, fields: dict, time=None):
        point = Point(measurement)
        for k, v in tags.items():
            point = point.tag(k, str(v))
        for k, v in fields.items():
            point = point.field(k, v)
        if time:
            point = point.time(time)
        self.write_api.write(bucket=self.bucket, org=self.org, record=point)

    def write_points(self, points):
        self.write_api.write(bucket=self.bucket, org=self.org, record=points)

    def query(self, flux_query: str):
        return self.query_api.query(flux_query)

    def close(self):
        self.client.close()


influxdb_manager = InfluxDBManager()
