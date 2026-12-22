import React from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * Flat solid-color geometric brand mark for U Quiz.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 32,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect width="40" height="40" rx="10" className="fill-slate-900 dark:fill-emerald-500" />
      <path
        d="M12.5 11.5V22C12.5 26.1421 15.8579 29.5 20 29.5C24.1421 29.5 27.5 26.1421 27.5 22V11.5H23.25V21.75C23.25 23.683 21.795 25.25 20 25.25C18.205 25.25 16.75 23.683 16.75 21.75V11.5H12.5Z"
        className="fill-emerald-400 dark:fill-slate-950"
      />
      <rect
        x="26.5"
        y="7.5"
        width="6"
        height="6"
        rx="1.5"
        className="fill-emerald-400 dark:fill-slate-950"
      />
    </svg>
  );
};

interface BrandWordmarkProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showDomain?: boolean;
  className?: string;
}

export const BrandWordmark: React.FC<BrandWordmarkProps> = ({
  size = 'md',
  showDomain = false,
  className = '',
}) => {
  const iconSize = size === 'sm' ? 28 : size === 'md' ? 32 : size === 'lg' ? 40 : 48;
  const textClass =
    size === 'sm'
      ? 'text-sm font-bold'
      : size === 'md'
        ? 'text-[17px] font-extrabold'
        : size === 'lg'
          ? 'text-2xl font-extrabold'
          : 'text-3xl font-black';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}>
      <BrandMark size={iconSize} />
      <span className="inline-flex flex-col leading-none">
        <span className={`${textClass} font-display tracking-tight text-slate-900 dark:text-white`}>
          U <span className="text-emerald-600 dark:text-emerald-400">Quiz</span>
        </span>
        {showDomain && (
          <span className="text-[11px] font-mono font-medium text-slate-500 dark:text-slate-400 mt-1">
            uquizzes.vercel.app
          </span>
        )}
      </span>
    </span>
  );
};
