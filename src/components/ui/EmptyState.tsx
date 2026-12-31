import { ReactNode } from 'react';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center px-6 py-12 border border-[#E5E7EB] rounded-[14px] bg-[#F7F7F7]/60">
      {icon && (
        <div className="w-11 h-11 rounded-[10px] bg-white border border-[#E5E7EB] flex items-center justify-center text-[#176B58] mb-4">
          {icon}
        </div>
      )}
      <h2 className="text-base font-semibold text-[#222222]">{title}</h2>
      <p className="mt-1.5 max-w-md text-sm text-[#5C636A] leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
