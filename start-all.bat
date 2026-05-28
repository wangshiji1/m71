@echo off
echo ========================================
echo 城市管网监测系统 - 启动脚本
echo ========================================

echo.
echo [1/3] 启动后端服务...
cd backend
start "API Gateway" cmd /k "cd /d %cd% && set PYTHONPATH=%cd% && python services/api-gateway/main.py"

timeout /t 3 /nobreak > nul

echo.
echo [2/3] 启动前端服务...
cd ../frontend
start "Frontend" cmd /k "cd /d %cd% && npm install && npm run dev"

timeout /t 5 /nobreak > nul

echo.
echo ========================================
echo 系统启动完成！
echo ========================================
echo API文档: http://localhost:8000/docs
echo 前端页面: http://localhost:3000
echo 默认账号: admin / admin123
echo.
echo 提示: 如需初始化演示数据，请运行 backend/scripts/init_demo_data.py
pause
