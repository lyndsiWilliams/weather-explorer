import { Info } from "lucide-react";
import { TooltipButton } from "./TooltipButton";

interface RateLimitNoticeProps {
  label: string;
  message: string;
}

export function RateLimitNotice({ label, message }: RateLimitNoticeProps) {
  return (
    <span className="inline-flex items-center gap-1 text-red-700">
      <span role="alert">Rate limit reached.</span>
      <TooltipButton
        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-700"
        description={message}
        label={label}
      >
        <Info aria-hidden="true" focusable="false" size={16} />
      </TooltipButton>
    </span>
  );
}
