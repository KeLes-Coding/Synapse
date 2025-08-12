// Filename: pc_side/frontend/js/main.js
document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('drawing-canvas');
    const ctx = canvas.getContext('2d');
    const statusOverlay = document.getElementById('status-overlay');

    // --- Canvas 初始化 ---
    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        // 注意：每次调整大小后，画布内容会被清空，需要服务器侧逻辑来重绘（如果需要）
        // 在我们当前的实时同步场景下，通常不需要重绘历史。
    }
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();


    // --- WebSocket 连接 ---
    const serverAddress = `ws://${window.location.hostname}:18085/ws`;
    let socket;

    function connect() {
        socket = new WebSocket(serverAddress);

        socket.onopen = function(e) {
            console.log("[open] 连接已成功建立");
            statusOverlay.textContent = "已连接到 Synapse 服务器";
            statusOverlay.style.backgroundColor = 'rgba(46, 204, 113, 0.7)'; // 绿色
        };

        socket.onmessage = function(event) {
            try {
                const message = JSON.parse(event.data);
                handleMessage(message);
            } catch (error) {
                console.error("解析 JSON 失败:", error);
            }
        };

        socket.onclose = function(event) {
            if (event.wasClean) {
                console.log(`[close] 连接已正常关闭, code=${event.code} reason=${event.reason}`);
            } else {
                console.log('[close] 连接意外断开');
            }
            statusOverlay.textContent = "连接已断开，正在尝试重连...";
            statusOverlay.style.backgroundColor = 'rgba(231, 76, 60, 0.7)'; // 红色
            // 实现简单的断线重连逻辑
            setTimeout(connect, 3000); // 3秒后尝试重连
        };

        socket.onerror = function(error) {
            console.error(`[error] ${error.message}`);
        };
    }

    connect(); // 首次加载时自动连接


    // --- 消息处理与绘图逻辑 ---
    function handleMessage(message) {
        if (!message.type) return;

        switch (message.type) {
            case 'draw':
                drawStroke(message.data);
                break;
            case 'control':
                handleControlCommand(message.event_name);
                break;
            default:
                console.warn("未知的消息类型:", message.type);
        }
    }

    function handleControlCommand(command) {
        switch (command) {
            case 'clear_canvas':
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                console.log("控制指令: 清空画布");
                break;
            // 未来可以扩展 undo, redo 等指令
            default:
                console.warn("未知的控制指令:", command);
        }
    }

    function drawStroke(stroke) {
        if (!stroke || !stroke.points || stroke.points.length < 1) {
            return;
        }

        const points = stroke.points;

        // 设置画笔/橡皮擦属性
        if (stroke.isEraser) {
            ctx.globalCompositeOperation = 'destination-out';
            ctx.lineWidth = stroke.baseStrokeWidth;
        } else {
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = convertAndroidColor(stroke.color);
            // 注意：画笔的宽度将在循环中根据压力动态设置
        }
        
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(points[0].x, points[0].y);

        // 【已修正】使用 lineTo 直接连接点，确保笔迹被正确绘制
        for (let i = 1; i < points.length; i++) {
            // 如果是画笔，需要根据压力动态计算宽度
            if (!stroke.isEraser) {
                // 我们基于当前点和前一个点的平均压力来决定这段线段的宽度
                const avgPressure = (points[i-1].pressure + points[i].pressure) / 2;
                ctx.lineWidth = Math.max(1, avgPressure * stroke.baseStrokeWidth);
            }
            ctx.lineTo(points[i].x, points[i].y);
        }
        
        // 调用 stroke() 将路径实际绘制到画布上
        ctx.stroke();
    }

    /**
     * 将 Android 的 ARGB int 颜色值转换为 CSS 的 rgba() 字符串
     * @param {number} androidColor - 例如 -65536 代表不透明的红色
     * @returns {string} - 例如 "rgba(255,0,0,1)"
     */
    function convertAndroidColor(androidColor) {
        const a = (androidColor >> 24) & 0xff;
        const r = (androidColor >> 16) & 0xff;
        const g = (androidColor >> 8) & 0xff;
        const b = androidColor & 0xff;
        return `rgba(${r},${g},${b},${a / 255})`;
    }
});