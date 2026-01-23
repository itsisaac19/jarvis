import { useEffect, useRef } from 'react';
import { useNewsStore } from '../stores/NewsStore';
import { GridContainer } from '../../../features/grid/components/grid-container';
import { NewsTile } from './news-tile';
import { animate } from 'animejs';
import { Howl } from 'howler';

export const NewsWidget = () => {
    const { data, fetchNews } = useNewsStore();

    const gridRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        fetchNews();
    }, []);

    useEffect(() => {
        //if (data) { console.log('Gmail data updated:', data); }
        if (!data || !gridRef.current) return;
        const container = gridRef.current;

        container.scrollTop = container.scrollHeight;

        animate(container, { 
            scrollTop: {
                to: 0,
                duration: 3500, 
                ease: 'inOut(3)',
                delay: 500
            }, 
            opacity: {
                to: 1,
                duration: 1500,  
                delay: 1000,
                ease: 'out(1)',
            },
            onBegin: async () => {
                await new Promise(res => setTimeout(res, 500));
                new Howl({
                    src: ['/assets/shimmer-synth.wav'],
                    volume: 0.4,
                }).play();
            }
        });
    }, [data]);

    if (!data) {
        return <></>;
    }

    // Rest of your component...
    return (
        <div className="news-widget">
            <div className="widget-label">News</div>
            <GridContainer ref={gridRef} className="news-grid">
                {data.map((article, index) => (
                    <NewsTile key={index} article={article} className="news-tile-wrapper" /> 
                ))}
            </GridContainer>
        </div>
    );
}