// GmailStore.ts
//import { getHardCodedNewsData } from './example-data';
import { create } from 'zustand';
import { type gmail_v1 } from 'googleapis/build/src/apis/gmail/v1';
import { type OAuth2Client } from 'google-auth-library/build/src';
import { GmailAuthResponse, SerializableGmailMessage } from '../../../main/services/gmailService';
import { MessageManager } from '../utils/MessageManager';
import { dataCache } from '~/utils/cache';

const useHardcodedData = false; // Set to false to disable caching

interface GmailState {
    // State
    data: MessageManager[] | null;
    isLoading: boolean;
    error: string | null;
    lastUpdated: Date | null;
    // Actions
    fetchMail: (searchTerm?: string) => Promise<void>;
    authorize: () => Promise<GmailAuthResponse>;
    clearError: () => void;
    reset: () => void;
}

export const useGmailStore = create<GmailState>((set, get) => ({
    // Initial state
    data: null,
    isLoading: false,
    error: null,
    lastUpdated: null,
    
    // Actions
    authorize: async () => {
        try {
            const auth = await window.electronAPI.fetchGmailAuth();
            if (auth.success) {
                console.log('Gmail authorization successful');
                return auth.data;
            } else {
                throw new Error(auth.error || 'Failed to authorize Gmail');
            }
        } catch (error) {
            console.error('Error during Gmail authorization:', error);
            throw error instanceof Error ? error : new Error('Unknown error during Gmail authorization');
        }
    },

    fetchMail: async (searchTerm: string) => {
        set({ isLoading: true, error: null });

        const cachedGmail = dataCache.get('gmail');
        if (cachedGmail) {
            const managedData = (cachedGmail as SerializableGmailMessage[]).map(msg => {
                const manager = new MessageManager(msg);
                return manager;
            });

            set({
                data: managedData,
                isLoading: false,
                lastUpdated: new Date(),
                error: null
            });
            return;
        }

        try {
            // Use the exposed electronAPI instead of direct ipcRenderer
            const result = await window.electronAPI.fetchGmail(searchTerm);
            
            if (result.success) {
                console.log(`%c[FRESH HIT] gmail data`, 'color: #3fa4de;' ,{ data: result.data });
                const data = result.data as SerializableGmailMessage[];
                
                dataCache.set('gmail', data);

                const managedData = data.map(msg => {
                    const manager = new MessageManager(msg);
                    return manager;
                });

                set({
                    data: managedData,
                    isLoading: false,
                    lastUpdated: new Date(),
                    error: null
                });
            } else {
                throw new Error(result.error);
            }
        } catch (error) {
            console.error('Error fetching mail:', error);
            set({
                isLoading: false,
                error: error instanceof Error ? error.message : 'Unknown error',
                data: null
            });
        }
    },

    clearError: () => set({ error: null }),

    reset: () => set({
        data: null,
        isLoading: false,
        error: null,
        lastUpdated: null
    }),
}));