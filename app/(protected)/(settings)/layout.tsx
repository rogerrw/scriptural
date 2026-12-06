import React from 'react';
import SettingsNav from './SettingsNav';

const SettingsLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <div className="fadein flex gap-8">
      <SettingsNav />
      {children}
    </div>
  );
};

export default SettingsLayout;
