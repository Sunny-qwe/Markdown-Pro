import React from 'react';
import { Wifi, Signal, BatteryFull } from 'lucide-react';

export const StatusBar: React.FC<{ white?: boolean; showIsland?: boolean }> = ({
  white = false,
  showIsland = true,
}) => (
  <div className={`mp-status-bar ${white ? 'bg-white' : ''}`}>
    <span>9:41</span>
    {showIsland && (
      <div className="mp-dynamic-island">
        <div className="mp-island-lens" />
      </div>
    )}
    <div className="mp-status-icons">
      <Signal size={13} strokeWidth={2.5} />
      <Wifi size={13} strokeWidth={2.5} />
      <BatteryFull size={16} strokeWidth={2.2} />
    </div>
  </div>
);
