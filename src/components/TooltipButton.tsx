import {
  autoUpdate,
  flip,
  FloatingPortal,
  offset,
  safePolygon,
  shift,
  useClick,
  useDismiss,
  useFloating,
  useFocus,
  useHover,
  useInteractions,
  useRole,
} from "@floating-ui/react";
import { useState, type ReactNode } from "react";

interface TooltipButtonProps {
  children: ReactNode;
  className: string;
  description: string;
  label: string;
  tabIndex?: number;
}

export function TooltipButton({
  children,
  className,
  description,
  label,
  tabIndex,
}: TooltipButtonProps) {
  const [open, setOpen] = useState(false);
  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "top",
    middleware: [offset(6), flip(), shift({ padding: 8 })],
    whileElementsMounted: autoUpdate,
  });
  const { setReference, setFloating } = refs;
  const hover = useHover(context, {
    mouseOnly: true,
    // Keep the tooltip open while the pointer moves from the button to it.
    handleClose: safePolygon(),
  });
  const focus = useFocus(context);
  const click = useClick(context);
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: "tooltip" });
  const { getReferenceProps, getFloatingProps } = useInteractions([
    hover,
    focus,
    click,
    dismiss,
    role,
  ]);

  return (
    <>
      <button
        {...getReferenceProps()}
        aria-label={label}
        className={className}
        ref={setReference}
        tabIndex={tabIndex}
        type="button"
      >
        {children}
      </button>
      {open && (
        <FloatingPortal>
          <div
            {...getFloatingProps()}
            className="z-50 max-w-xs rounded bg-slate-900 px-2 py-1 text-sm break-words text-white shadow"
            ref={setFloating}
            style={floatingStyles}
          >
            {description}
          </div>
        </FloatingPortal>
      )}
    </>
  );
}
