import React from 'react';

export const BrandLogo: React.FC<{ size?: 'sm' | 'lg' }> = ({ size = 'sm' }) => {
  const isLg = size === 'lg';
  return (
    <div className={isLg ? 'mp-brand-logo mp-brand-logo-lg' : 'mp-brand-logo'}>
      <svg width={isLg ? 42 : 22} height={isLg ? 42 : 22} viewBox="0 0 100 100" fill="none">
        <path
          d="M16 78V26h14l16 27 16-27h14v52H63V48L49 70h-6L29 48v30H16z"
          fill="#FFFFFF"
        />
        <path d="M72 78l16-30 6 3-16 30-7 2 1-5z" fill="#FFFFFF" opacity="0.96" />
        <circle cx="91" cy="48" r="2.8" fill="#FFFFFF" />
      </svg>
    </div>
  );
};
