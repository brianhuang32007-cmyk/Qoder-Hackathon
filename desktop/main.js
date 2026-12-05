const { app, BrowserWindow, shell, nativeImage } = require('electron')
const path = require('path')
const fs = require('fs')
const http = require('http')
const { spawn } = require('child_process')

app.setName('MicroFind')

const PORT = Number(process.env.MICROFIND_PORT || 8791)
let backend = null

// Where the repo (with server/ and node_modules/) lives. In development that is
// the folder above desktop/. A packaged app reads backend-path.json, written by
// "npm run package", because the .app bundle only contains desktop/.
function repoRoot () {
  if (process.env.MICROFIND_REPO) return process.env.MICROFIND_REPO
  const dev = path.resolve(__dirname, '..')
  if (fs.existsSync(path.join(dev, 'server', 'src', 'index.ts'))) return dev
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(__dirname, 'backend-path.json'), 'utf8'))
    if (cfg.repo && fs.existsSync(path.join(cfg.repo, 'server', 'src', 'index.ts'))) return cfg.repo
  } catch (e) { /* no config */ }
  return null
}

// Up only if the answer comes from MicroFind's own server (another app may use the port).
function ping (cb) {
  const req = http.get({ host: '127.0.0.1', port: PORT, path: '/api/health', timeout: 1500 }, (res) => {
    let body = ''
    res.setEncoding('utf8')
    res.on('data', (c) => { body += c })
    res.on('end', () => { try { cb(res.statusCode === 200 && JSON.parse(body).service === 'microfind-agents') } catch (e) { cb(false) } })
  })
  req.on('error', () => cb(false))
  req.on('timeout', () => { req.destroy(); cb(false) })
}

// Start the agent server (Express + agents) using Electron's own Node, so the
// app does not depend on a node binary being on the PATH.
function startBackend () {
  ping((up) => {
    if (up) { console.log('[MicroFind] agent server already running on ' + PORT); return }
    const root = repoRoot()
    if (!root) { console.log('[MicroFind] no server folder found; using built-in agents'); return }
    const tsx = path.join(root, 'node_modules', 'tsx', 'dist', 'cli.mjs')
    const entry = path.join(root, 'server', 'src', 'index.ts')
    if (!fs.existsSync(tsx)) { console.log('[MicroFind] tsx missing; run npm install in ' + root); return }
    const logFile = path.join(app.getPath('userData'), 'agent-server.log')
    const out = fs.openSync(logFile, 'a')
    backend = spawn(process.execPath, [tsx, entry], {
      cwd: root,
      env: Object.assign({}, process.env, { ELECTRON_RUN_AS_NODE: '1', PORT: String(PORT) }),
      stdio: ['ignore', out, out]
    })
    backend.on('exit', (code) => { console.log('[MicroFind] agent server exited with ' + code); backend = null })
    console.log('[MicroFind] started agent server, log: ' + logFile)
  })
}

function stopBackend () {
  if (backend && !backend.killed) { try { backend.kill() } catch (e) { /* already gone */ } }
  backend = null
}

// Load the pages live from the project folder when it exists, so every edit
// shows up without repackaging. Falls back to the copy inside the .app bundle.
function appDir () {
  const root = repoRoot()
  const live = root && path.join(root, 'desktop', 'app')
  if (live && fs.existsSync(path.join(live, 'index.html'))) return live
  return path.join(__dirname, 'app')
}

// Reload the window when any page file changes (debounced). State lives in
// localStorage, so the owner keeps their place and data.
function watchForChanges (win, dir) {
  let timer = null
  try {
    fs.watch(dir, { recursive: true }, (evt, file) => {
      if (!file || /(^|\/)\./.test(file)) return
      clearTimeout(timer)
      timer = setTimeout(() => { if (!win.isDestroyed()) win.webContents.reloadIgnoringCache() }, 500)
    })
  } catch (e) { console.log('[MicroFind] live reload unavailable: ' + e.message) }
}

function createWindow () {
  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 720,
    title: 'MicroFind',
    backgroundColor: '#f7f9f8',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 18, y: 20 },
    icon: path.join(__dirname, 'build', 'logo.png'),
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  })
  const dir = appDir()
  win.loadFile(path.join(dir, 'index.html'))
  watchForChanges(win, dir)
  console.log('[MicroFind] pages from ' + dir)
  // Open external links in the user's browser, not inside the app
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' } })
}

app.whenReady().then(() => {
  if (process.platform === 'darwin' && app.dock) {
    app.dock.setIcon(nativeImage.createFromPath(path.join(__dirname, 'build', 'logo.png')))
  }
  startBackend()
  createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})

app.on('before-quit', stopBackend)
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
