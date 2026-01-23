import { useEffect, useRef } from 'react';
import { useGmailStore } from '../stores/GmailStore';
import { GridContainer } from '~/features/grid/components/grid-container';
import { GridItem } from '~/features/grid/components/grid-item';

import { animate } from "animejs";

export const GmailWidget = () => {
    const { data, authorize, fetchMail } = useGmailStore();

    const gridRef = useRef<HTMLDivElement>(null);

    const initialize = async () => {
        try {
            await authorize();
        } catch (error) {
            console.error('Gmail authorization failed:', error);
        }

        fetchMail('category:primary'); // Fetch all emails initially
    }

    useEffect(() => {
        // Automatically authorize on mount
        initialize();
    }, [authorize]);

    useEffect(() => {
        //if (data) { console.log('Gmail data updated:', data); }
        if (!data || !gridRef.current) return;
        const container = gridRef.current;

        container.scrollTop = container.scrollHeight;

        animate(container, { 
            scrollTop: {
                to: 0,
                duration: 2500, 
                ease: 'inOut(2)',
                delay: 1000
            }, 
            opacity: {
                to: 1,
                duration: 1500, 
                delay: 1000,
                ease: 'out(1)',
            }
        });
    }, [data]);

    // Rest of your component...
    return (
        <div className="gmail-widget">
            {data ? <>
                <div className="widget-label">Inbox</div>
                <div className="messages-wrapper">
                    <GridContainer ref={gridRef} className="messages-grid">
                        {data.map((manager) => {
                            const message = manager.message;
                            return (
                            <GridItem key={message.id} className="message-item">
                                <div className="top-line">
                                    <div className="sender">{manager.getSender().name}</div>
                                    <div className="internal-date">{manager.getFormattedDate()}</div>
                                </div>
                                <div className="bottom-line">
                                    <div className='subject'>{manager.getHeaderByName('Subject')}</div>
                                </div>

                                {/* Render other message details as needed */}
                            </GridItem>
                            )
                        })}
                    </GridContainer>
                </div>

            </> : <button onClick={authorize}>Authorize</button>}
        </div>
    );
}