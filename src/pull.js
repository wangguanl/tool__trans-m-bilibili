/**
 * @method 用 adb 把手机（或其他 Android 设备）上的目录/文件拉取到本地
 *
 * 用法：node ./src/pull.js [远端路径] [本地路径]
 *   远端路径 默认 /sdcard/Android/data/tv.danmaku.bili/download
 *   本地路径 默认 ./download
 *   语义：把「远端目录」下的内容增量同步到「本地目录」，已存在的顶层条目跳过；
 *        远端是文件时直接拉到本地路径。
 *
 * 环境变量：ADB=adb 可执行文件路径（默认走 PATH）；ADB_SERIAL=指定设备序列号
 **/
const { execFileSync, spawnSync } = require('child_process'),
  Path = require('path'),
  Fs = require('fs');

const ADB = process.env.ADB || 'adb',
  DEFAULT_REMOTE = '/sdcard/Android/data/tv.danmaku.bili/download';

const [remoteArg, localArg] = process.argv.slice(2),
  REMOTE = remoteArg || DEFAULT_REMOTE,
  LOCAL = Path.resolve(process.cwd(), localArg || 'download');

// 选择设备：优先环境变量，其次唯一的真机（排除模拟器与 tcp 调试设备）
function pickSerial() {
  if (process.env.ADB_SERIAL) return process.env.ADB_SERIAL;
  const stdout = execFileSync(ADB, ['devices'], { encoding: 'utf8' });
  const serials = stdout
    .split(/\r?\n/)
    .filter(line => /\bdevice\b$/.test(line) && !/^List/.test(line))
    .map(line => line.trim().split(/\s+/)[0]);
  const physical = serials.filter(
    s => !/^emulator-/.test(s) && !/^(127\.0\.0\.1|localhost):/.test(s)
  );
  if (physical.length === 1) return physical[0];
  if (serials.length === 1) return serials[0];
  throw new Error(
    `无法自动选择设备，当前已连接：${serials.join(', ') || '无'}\n` +
      `请设置环境变量 ADB_SERIAL=<序列号> 指定设备。`
  );
}

const shell = (serial, cmd) =>
  execFileSync(ADB, ['-s', serial, 'shell', cmd], { encoding: 'utf8' });

// 判断远端是目录/文件/不存在
function statRemote(serial, p) {
  const out = shell(serial, `[ -d "${p}" ] && echo D || { [ -e "${p}" ] && echo F || echo X; }`).trim();
  return out.endsWith('D') ? 'dir' : out.endsWith('F') ? 'file' : 'missing';
}

const listNames = (serial, dir) =>
  shell(serial, `ls -1 "${dir}"`)
    .split(/\r?\n/)
    .map(name => name.trim())
    .filter(Boolean);

function pull(serial, remote, local) {
  const r = spawnSync(ADB, ['-s', serial, 'pull', remote, local], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`adb pull 失败（退出码 ${r.status}）：${remote}`);
}

(async () => {
  const serial = pickSerial();
  console.log(`使用设备：${serial}`);

  const kind = statRemote(serial, REMOTE);
  if (kind === 'missing') throw new Error(`远端路径不存在：${REMOTE}`);

  if (kind === 'file') {
    console.log(`正在拉取文件：${REMOTE} -> ${LOCAL}`);
    pull(serial, REMOTE, LOCAL);
    console.log('完成');
    return;
  }

  const remoteNames = listNames(serial, REMOTE);
  Fs.mkdirSync(LOCAL, { recursive: true });
  const localNames = new Set(Fs.readdirSync(LOCAL));
  const missing = remoteNames.filter(name => !localNames.has(name));

  if (!missing.length) {
    console.log(`已是最新：${remoteNames.length} 个条目都已存在于 ${LOCAL}`);
    return;
  }

  // 本地目录已存在，adb pull 会在其下创建与远端同名的子目录
  console.log(`拉取 ${missing.length}/${remoteNames.length} 个条目：${REMOTE} -> ${LOCAL}`);
  for (const name of missing) {
    pull(serial, `${REMOTE}/${name}`, LOCAL);
  }
  console.log(`完成，${LOCAL} 现有 ${remoteNames.length} 个条目`);
})().catch(err => {
  if (err.code === 'ENOENT') {
    console.error(
      '找不到 adb，请设置环境变量 ADB=<adb.exe 路径>，或确保 adb 在 PATH 中。'
    );
  } else {
    console.error(err.message);
  }
  process.exit(1);
});
