import { ReactNode } from 'react';

interface GridContainerProps {
    children: ReactNode;
    className?: string;
    ref?: React.Ref<HTMLDivElement>;
}

export const GridContainer = (props: GridContainerProps) => {
    const { children, className, ref } = props;

    return (
        <div ref={ref} className={`grid-container ${className || ''}`}>
            {children}
        </div>
    );
};