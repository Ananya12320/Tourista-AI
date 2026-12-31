import { useNavigate } from 'react-router-dom';
import { ArrowRight, MessageSquare } from 'lucide-react';
import { AppModuleMeta } from '../types';
import { Button } from '../components/ui/Button';

interface ModuleFoundationPageProps {
  module: AppModuleMeta;
  capabilities: string[];
  assistantPrompt: string;
}

export function ModuleFoundationPage({
  module,
  capabilities,
  assistantPrompt,
}: ModuleFoundationPageProps) {
  const navigate = useNavigate();

  const handleLaunchAssistant = () => {
    navigate('/', { state: { initialPrompt: assistantPrompt } });
  };

  return (
    <div className="flex-1 overflow-y-auto px-3.5 sm:px-4 lg:px-8 py-5 sm:py-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="border border-[#E5E7EB] dark:border-[#334155] rounded-[14px] bg-white dark:bg-[#1E293B] p-5 sm:p-8 space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-medium text-[#176B58] dark:text-emerald-400">
              Module Foundation · Stage 01 Architecture
            </p>
            <h1 className="text-xl sm:text-2xl font-semibold text-[#222222] dark:text-[#F8FAFC]">
              {module.label}
            </h1>
            <p className="text-sm text-[#5C636A] dark:text-[#94A3B8] leading-relaxed">
              {module.description}
            </p>
          </div>

          <div className="border-t border-[#E5E7EB] dark:border-[#334155] pt-5 space-y-3">
            <h2 className="text-sm font-semibold text-[#222222] dark:text-[#F8FAFC]">
              Planned Workspace Capabilities
            </h2>
            <ul className="space-y-2 text-sm text-[#5C636A] dark:text-[#94A3B8]">
              {capabilities.map((cap) => (
                <li key={cap} className="flex items-start gap-2.5">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#176B58] dark:bg-emerald-400 mt-2 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-t border-[#E5E7EB] dark:border-[#334155] pt-5 flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              size="md"
              leftIcon={<MessageSquare className="w-4 h-4" />}
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={handleLaunchAssistant}
            >
              Start in AI Assistant
            </Button>
            <Button
              variant="secondary"
              size="md"
              onClick={() => navigate('/')}
            >
              Open Blank Chat
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
