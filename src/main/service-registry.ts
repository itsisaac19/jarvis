export interface ServiceMetadata {
    name: string;
    methods: {
        name: string;
        channel: string;
        description?: string;
    }[];
}

export const serviceRegistry: ServiceMetadata[] = [
    {
        name: 'news',
        methods: [
            { name: 'fetchNews', channel: 'fetch-news' }
        ]
    },
    {
        name: 'gmail', 
        methods: [
            { name: 'fetchGmail', channel: 'fetch-gmail' },
            { name: 'fetchGmailAuth', channel: 'fetch-gmail-auth' }
        ]
    }
];