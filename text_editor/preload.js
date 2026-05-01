const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('app', {
  openFileDialog: ()             => ipcRenderer.invoke('open-file-dialog'),
  readFile:       (path)         => ipcRenderer.invoke('read-file', path),
  saveFile:       (path, content) => ipcRenderer.invoke('save-file', path, content)
})
