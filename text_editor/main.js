const { app, BrowserWindow, dialog, ipcMain } = require('electron')
const path = require('path')
const fs = require('fs')

let mainWindow = null

app.whenReady().then(() => {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    backgroundColor: '#0f0f0f',
    titleBarStyle: 'hiddenInset',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.loadFile('renderer/index.html')

  mainWindow.on('close', async (e) => {
    e.preventDefault()
    await mainWindow.webContents.executeJavaScript('window.__autoSave && window.__autoSave()')
    mainWindow.destroy()
  })
})

ipcMain.handle('open-file-dialog', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog({
    filters: [
      { name: 'Tidal Files', extensions: ['tidal'] },
      { name: 'All Files', extensions: ['*'] }
    ],
    properties: ['openFile']
  })
  if (canceled) return null
  const filePath = filePaths[0]
  const content = fs.readFileSync(filePath, 'utf8')
  return { path: filePath, content }
})

ipcMain.handle('read-file',  (_, filePath) => fs.readFileSync(filePath, 'utf8'))
ipcMain.handle('save-file',  (_, filePath, content) => fs.writeFileSync(filePath, content, 'utf8'))

app.on('window-all-closed', () => app.quit())
