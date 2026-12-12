# 把手机 B 站缓存转成 MP4

把手机 B 站（`tv.danmaku.bili`）的离线缓存（分片的 `.m4s` / `.blv` 文件）合并成可直接播放的 `.mp4`。

## 环境要求

- **Node.js**
- **adb**（Android Platform Tools）：需在 `PATH` 中，或用环境变量 `ADB` 指定 `adb.exe` 路径
- **手机**：开启「USB 调试」，用数据线连接电脑，并在手机上允许调试授权
- **ffmpeg**：由依赖 `@ffmpeg-installer/ffmpeg` 自带，无需单独安装。
  若该依赖安装失败，可自行下载 [FFmpeg.exe](https://github.com/BtbN/FFmpeg-Builds/releases) 并加入环境变量。

## 使用步骤

### 1. 拉取手机缓存到本地 `download`

```bash
yarn pull
```

等价于把手机上的 `/sdcard/Android/data/tv.danmaku.bili/download` 拉取到项目里的 `./download`。

通用用法（可指定任意远端路径与本地路径）：

```bash
node ./src/pull.js [远端路径] [本地路径]
```

- 两个参数均可省略：远端默认 `/sdcard/Android/data/tv.danmaku.bili/download`，本地默认 `./download`。
- **语义**：把「远端目录」下的内容**增量同步**到「本地目录」，已存在的顶层条目会跳过；远端是**文件**时直接拉到本地路径。
- 例：

```bash
node ./src/pull.js /sdcard/Movies ./movies
```

> 也可以用资源管理器手动把 `Android -> data -> tv.danmaku.bili -> download` 复制到 `download`，
> 但 adb pull 更快：实测 adb 约 **36MB/s**，资源管理器复制约 **13MB/s**，快约 **2.7 倍**（文件越多差距越大）。

### 2. 安装依赖

```bash
yarn
```

### 3. 执行转换

```bash
yarn build
```

## 参数与环境变量

| 变量 | 说明 |
| --- | --- |
| `ADB` | adb 可执行文件路径，默认走 `PATH` |
| `ADB_SERIAL` | 指定设备序列号（连接了多台设备时必填） |

示例（PowerShell）：

```powershell
$env:ADB_SERIAL="7b2dfc42"; yarn pull
```

## 输出说明

- 结果输出到项目根目录的 `dist/`，按视频集合分目录，每个 P 一个 `.mp4`。
- 已生成的 MP4 会被**跳过**，重复执行 `yarn build` 只处理新增或上次失败的部分。
- 合成失败的文件会记录到 `err.log.json`。

## 缓存目录结构

```
download/
└── {视频集合 id}/
    └── {cid}/                    # 合集类可能是 c_xxxx
        ├── entry.json            # 标题、分P信息等
        ├── danmaku.xml
        └── {清晰度 id}/          # 如 80
            ├── video.m4s
            ├── audio.m4s
            └── index.json
```

## 常见问题

| 现象 | 处理 |
| --- | --- |
| 报「无法自动选择设备」 | 同时连了多台设备（模拟器 / 网络 adb）。用 `ADB_SERIAL` 指定手机 |
| 报「找不到 adb」 | adb 不在 `PATH`，用 `ADB` 指向 `adb.exe` |
| 报「远端路径不存在」 | 手机未解锁 / 未授权 / 未开 USB 调试，或该路径确实不存在 |
| 拉取慢或中断 | 解锁手机并保持屏幕常亮；adb pull 可重复执行，已拉取的目录会跳过 |
| 找不到缓存 | 确认手机上已「缓存」过视频，路径为 `Android/data/tv.danmaku.bili/download` |

## 其他

- `src/`：手机缓存的转换流程（主流程，即 `yarn build`）。
- `src-pc/`：PC 端缓存的转换尝试，尚未完成，暂不可用。
