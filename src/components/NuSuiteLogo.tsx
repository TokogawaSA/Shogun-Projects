import React from 'react';
import clsx from 'clsx';

interface NuSuiteLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showPlateInLight?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<NuSuiteLogoProps['size']>, string> = {
  sm: 'h-6 w-auto',
  md: 'h-8 w-auto',
  lg: 'h-12 w-auto',
};

export const NuSuiteLogo: React.FC<NuSuiteLogoProps> = ({
  size = 'md',
  className,
  showPlateInLight = false,
}) => {
  return (
    <div
      className={clsx(
        'inline-flex items-center justify-center shrink-0',
        showPlateInLight && 'rounded-lg px-2 py-1 bg-transparent dark:bg-transparent',
        className
      )}
    >
      <img
        src="/nu-suite-logo.png"
        alt="NU-SUITE"
        className={clsx(SIZE_CLASSES[size], 'object-contain select-none')}
        draggable={false}
      />
    </div>
  );
};

export default NuSuiteLogo;
