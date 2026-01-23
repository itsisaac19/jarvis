// ChatStore.ts
import { animate } from 'animejs';
import { create } from 'zustand';

export interface Message {
    role: "user" | "assistant";
    content: string;
}

interface ChatBlock {
    transcript: string;
    response: string;
}

interface ChatState {
    chatBlocks: ChatBlock[];
    messages: Message[];
    isReady: boolean;

    addChatBlock: (userMessage: string, aiResponse: string) => ChatBlock;
    removeChatBlock: (index: number) => void;
    getChatBlock: (last: boolean, index?: number) => ChatBlock | null;
    updateLastChatBlock: (userMessage?: string, aiResponse?: string) => void;
    addMessage: (role: "user" | "assistant", content: string) => Message[];
    getMessages: () => Message[];
    
    setProgressBarValue: (value: number) => void;
    animateProgressBar: (duration: number) => void;

    setIsReady: (ready: boolean) => void;
}

export const useChatStore = create<ChatState>((set, get) => ({
    chatBlocks: [],
    messages: [],
    isReady: true,

    addChatBlock: (userMessage, aiResponse) => {
        const newBlock = { transcript: userMessage, response: aiResponse };
        set(state => ({ chatBlocks: [...state.chatBlocks, newBlock] }));
        return newBlock; // Return the new block
    },

    removeChatBlock: (index: number) => {
        set(state => {
            const newChatBlocks = [...state.chatBlocks];
            if (index >= 0 && index < newChatBlocks.length) {
                newChatBlocks.splice(index, 1);
            }
            return { chatBlocks: newChatBlocks };
        });
    },

    getChatBlock: (last: boolean, index?: number) => {
        const { chatBlocks } = get();
        if (last) {
            if (chatBlocks.length === 0) {
                return { transcript: '', response: '' };
            }
            return chatBlocks[chatBlocks.length - 1];
        }
        if (index === undefined || index < 0 || index >= chatBlocks.length) {
            return null;
        }
    },

    updateLastChatBlock: (userMessage, aiResponse) => {
        set(state => {
            const lastBlock = state.chatBlocks[state.chatBlocks.length - 1];
            if (lastBlock) {
                return {
                    chatBlocks: [
                        ...state.chatBlocks.slice(0, -1),
                        {
                            transcript: userMessage ?? lastBlock.transcript,
                            response: aiResponse ?? lastBlock.response,
                        },
                    ]
                };
            }
            return state;
        });
    },

    addMessage: (role, content) => {
        set(state => ({ messages: [...state.messages, { role, content }] }));
        return get().messages;
    },

    getMessages: () => {
        return get().messages;
    },

    setProgressBarValue: (value) => {
        animate('.progress-bar', { 
            width: `${value}%`,
            duration: 500,
            easing: 'linear',
        });
        const currentSpan = document.querySelector('.progress-bar-info .current');
        if (currentSpan) {
            const currentSeconds = Math.round((value / 100) * 10);
            currentSpan.textContent = currentSeconds.toString();
        }
    },
    animateProgressBar: (duration) => {
        // Animate the progress bar over the specified duration in milliseconds
        animate('.progress-bar', { 
            width: '100%',
            duration: duration,
            onUpdate: (anim) => {
                const currentSeconds = Math.round(anim.currentTime / 1000);
                const currentSpan = document.querySelector('.progress-bar-info .current');
                if (currentSpan) {
                    currentSpan.textContent = `${currentSeconds}`;
                }
            },
        })
    },
    
    setIsReady: (ready) => set({ isReady: ready }),
}));