import { contextBridge, ipcRenderer } from 'electron';
import { serviceRegistry } from './main/service-registry';

function createElectronAPI() {
    const api: Record<string, any> = {};
    
    serviceRegistry.forEach(service => {
        service.methods.forEach(method => {
            api[method.name] = (...args: any[]) => ipcRenderer.invoke(method.channel, ...args);
        });
    });
    
    return api;
}

contextBridge.exposeInMainWorld('electronAPI', createElectronAPI());