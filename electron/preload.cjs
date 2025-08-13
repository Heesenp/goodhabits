const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('api', {
  listHabits: () => ipcRenderer.invoke('db:listHabits'),
  createHabit: (payload) => ipcRenderer.invoke('db:createHabit', payload),
  updateHabit: (payload) => ipcRenderer.invoke('db:updateHabit', payload),
  archiveHabit: (id) => ipcRenderer.invoke('db:archiveHabit', id),
  getEntriesForYear: (habitId, year) => ipcRenderer.invoke('db:getEntriesForYear', habitId, year),
  toggleEntry: (payload) => ipcRenderer.invoke('db:toggleEntry', payload),
  stats: (habitId) => ipcRenderer.invoke('db:stats', habitId),
  setCount: (payload) => ipcRenderer.invoke('db:setCount', payload),
  exportAll: () => ipcRenderer.invoke('db:exportAll'),
  importAll: (data) => ipcRenderer.invoke('db:importAll', data)
})
