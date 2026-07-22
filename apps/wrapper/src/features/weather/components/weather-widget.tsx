import { useEffect } from 'react';
import { useWeatherStore } from '../stores/WeatherStore';
import { HourlyWeather } from './hourly-weather';
import { CurrentWeather } from './current-weather';

export const WeatherWidget = () => {
    const { fetchWeather } = useWeatherStore();

    useEffect(() => {
        fetchWeather();
    }, []);

    // Rest of your component...
    return (
        <div className="weather-widget">
            <div className="widget-label">Weather</div>
            <CurrentWeather baseDelay={0} />
            <HourlyWeather baseDelay={0} />
        </div>
    );
}