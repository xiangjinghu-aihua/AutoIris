# 车瞳 AutoIris ｜ 车联网违规感知与预警平台

本机单人联调版 · Python 3.12 / Starlette / SQLite / OpenCV / 原生 HTML、CSS、JavaScript

## 第一次使用

1. Windows 上完整解压后，双击 **启动平台.cmd**。启动窗口显示「平台已启动」后会自动打开浏览器，优先使用 Edge，其次是 Chrome 和系统默认浏览器。请保留启动窗口，可以最小化。若浏览器未弹出，可点「打开平台」重试，或点「复制地址」后在浏览器访问 http://127.0.0.1:8765/ 。点击「关闭服务」即可退出。重复启动会复用现有服务。启动失败时可在窗口点击「查看日志」，日志位置为 `data/launcher.log`。
2. 右上角选择 **演示数据**。点击实时预警，播放视频，跳到标记帧。选择「截取当前帧并脱敏」，拖动画框后导出 PNG。此操作仅遮挡导出的截图，原片和数据库预览图保持原样。
3. 输入复核人和复核意见，选择「采纳线索」或「排除线索」。在线索中心按状态查找，可重新复核；操作会追加到历史。采纳表示保留辅助线索。平台不作执法判定。
4. 进入「线索中心」按上报日期、类型、终端或地点筛选。CSV 只导出筛选后的文字记录，地点和终端代号仍需自行核对。统计按北京时间计算。采纳率分母是已复核的记录。
5. 选择 **实际接入**，在车辆管理登记终端编号和匿名车辆代号，再点「上报影像」。选择具体类型后进入待复核，留空则进入待分析，可由模型回传或手动转入复核。首次登记不会自动生成定位，需要终端发心跳。
6. 交规库可新增或编辑条目，按类型名称关联复核界面。预置的五条是项目观察提示，请补充经核实的正式条文及版本。

演示区首次启动生成 24 台模拟终端和 338 条近七日模拟记录，重复引用四段自制合成视频。识别类型、位置、标记时间和置信度均为模拟值，不能当作实测数据。模拟终端 CT-001 至 CT-018 预设在线。示意街道仅供展示。实际接入区展示相对坐标，位置相同时优先显示预警。所有记录可在列表查看。标红的是压线及逆向类型，颜色用于演示分类，不表示法定严重程度。

## 在另一台电脑安装

当前电脑的 Python 环境已通过测试。换电脑时建议安装 64 位 Python 3.12，在项目目录打开 PowerShell，首次安装需要网络。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\启动平台.cmd
```

如需在终端直接运行，使用 `python server.py`。若已创建虚拟环境，用 `.\.venv\Scripts\python.exe` 替代 python。默认端口 8765，如被其他服务占用，可先在 PowerShell 中执行 `$env:IRIS_PORT="8877"`，再运行 `python server.py`，访问相应端口。启动脚本固定使用 8765。

## 给车端与算法组的联调说明

启动服务后在另一个终端运行 `python demo_client.py`，会在**演示区**登记 SIM-900，发送一次位置心跳和一段样例视频，最后模拟算法回传。页面每 5 秒同步一次，点击铃铛可见未读预警。该脚本可作为对接样例。运行 `python selftest.py` 会在临时目录独立启动服务并跑完五组测试，退出后清理临时库。

- 本地演示接口使用 `http://127.0.0.1:8765/api/demo/`，实际接入改为 `/api/live/`。每次任务固定使用同一数据区，ID 仅在区内唯一。仅开放本机，实体终端可先把文件传到开发机再用客户端提交。
- 除上传外，POST 使用 JSON。正常写入返回 HTTP 200，上传成功返回 201。400 为参数错误，404 为未找到，409 为状态冲突。POST 需要 Content-Length。
- 下表中的 id 为接口返回的数字，如 1。界面显示的 CT000001 是格式化后的同一编号。

| 请求 | 必填及可选字段 |
| --- | --- |
| POST vehicles | device，alias。终端 ID 使用 2–32 位字母、数字、横线或下划线，首位为字母或数字。重复编号更新代号 |
| POST heartbeat | device，lng，lat，speed，location。经度、纬度为十进制度，车速为 km/h。建议每 30 秒发送一次，超过 120 秒离线 |
| POST upload | multipart/form-data。file、device、location 必填。可选 captured（北京时间 YYYY-MM-DD HH:mm:ss）、lng 和 lat、kind、note。单文件最大 100 MiB，支持 JPG、PNG、MP4、WebM，建议使用浏览器可播放的 H.264 或 VP8，视频最长两小时 |
| GET state | 返回 time、vehicles、events、rules。识别进程筛选 events 中 status 为「待分析」的任务 |
| GET media/{id}/original | 读取原片，支持 Range。预览使用 GET media/{id}/preview，视频默认取中间帧 |
| POST result | id、kind、model、score（0 到 1），可选 offset_s（片内秒数）。仅处理待分析任务，回传后转为待复核 |
| GET events/{id} | 读取原文件 SHA-256、文件名与处理历史 |
| GET track/{device} | 最近 30 次心跳，最新在前 |
| POST review | id、previous（当前状态）、status（目标状态）、actor、note。待分析转待复核需附 kind。待复核可转已采纳或已排除，已处理可转回待复核 |
| POST seen / POST read | id。前者标记单条，后者标记截至该编号的所有待复核项 |
| POST rules | kind、content、reference，按类型新增或更新 |

## 数据库与文件

`schema.sql` 定义 6 张表。每个区使用独立的 SQLite 文件和原片目录。实际接入库位于 `data/live/iris.db`，影像在 `data/live/media/`，演示库在 `data/demo/`。数据库首次运行时生成。备份应在停止服务后整体复制 data 和 samples 目录。分享源码请排除 data 目录，默认分发包没有运行数据。

| 表 | 作用及关系 |
| --- | --- |
| vehicles | 采集终端及车辆代号，id 为主键 |
| positions | 位置和心跳，按 device 关联 vehicles |
| media | 原片路径、预览图、字节数、时长、分辨率、SHA-256 |
| events | 线索及当前状态，device 关联车辆，media 关联影像 |
| history | event 对应线索编号，追加保存接收、分析、复核历史 |
| rules | 按 kind 唯一维护复核参考条目 |

可用 SQLite 客户端只读查看。以下查询列出待复核线索及其原片信息。

```sql
SELECT e.id, e.captured, v.alias, e.location, e.kind, e.score, m.filename, m.digest
FROM events AS e JOIN vehicles AS v ON v.id=e.device
JOIN media AS m ON m.id=e.media
WHERE e.status='待复核' ORDER BY e.id DESC;
```

## 使用范围

本版用于小规模、可信的本机联调。页面的管理员和复核人是显示代号，无登录鉴权，数据以本机文件保存。仅使用有权处理且已脱敏的测试素材。浏览器支持的编码因设备而异，无法播放时可下载原片核对。文件摘要用于复查完整性。

未接入实际检测权重、自动人脸车牌遮挡、实体摄像头或外部消息服务。当前预警为网页内提醒。实际设备联网前还需设计设备认证、账户权限、HTTPS、原片访问控制、数据留存与删除流程，并按数据量改用分页查询与独立存储。请勿把当前端口直接暴露在公网。
