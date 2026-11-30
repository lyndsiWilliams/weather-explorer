import { Maximize2, X } from "lucide-react";
import { useId, useRef, useState, type ReactNode } from "react";

interface ExpandableChartProps {
  canExpand?: boolean;
  description?: string;
  headerActions?: ReactNode;
  renderChart: (expanded: boolean) => ReactNode;
  title: string;
}

export function ExpandableChart({
  canExpand = true,
  description,
  headerActions,
  renderChart,
  title,
}: ExpandableChartProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const dialogHeadingId = useId();

  function openDialog() {
    dialogRef.current!.showModal();
    setIsExpanded(true);
  }

  function closeDialog() {
    dialogRef.current!.close();
    setIsExpanded(false);
  }

  return (
    <>
      <section
        aria-labelledby={headingId}
        className="min-w-0 rounded-md bg-slate-50 p-4"
      >
        <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1 basis-40">
            <h3
              className="text-lg font-semibold leading-6 text-slate-900"
              id={headingId}
            >
              {title}
            </h3>
            {description && (
              <p className="mt-1 text-sm leading-5 text-slate-600">
                {description}
              </p>
            )}
          </div>
          {(headerActions || canExpand) && (
            <div
              aria-label={`${title} chart actions`}
              className="ml-auto flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white p-1"
              role="group"
            >
              {headerActions}
              {canExpand && (
                <button
                  aria-haspopup="dialog"
                  aria-label={`Maximize ${title}`}
                  className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded text-sky-800 hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-sky-700"
                  onClick={openDialog}
                  type="button"
                >
                  <Maximize2 aria-hidden="true" size={18} />
                </button>
              )}
            </div>
          )}
        </div>
        {renderChart(false)}
      </section>
      {canExpand && (
        <dialog
          aria-labelledby={dialogHeadingId}
          className="m-auto max-h-[90vh] w-[calc(100vw_-_2rem)] max-w-7xl overflow-y-auto rounded-lg border-0 bg-white p-4 shadow-xl backdrop:bg-slate-950/60"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              closeDialog();
            }
          }}
          onCancel={(event) => {
            event.preventDefault();
            closeDialog();
          }}
          onClose={() => setIsExpanded(false)}
          ref={dialogRef}
        >
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1 basis-40">
              <h2
                className="text-xl font-semibold leading-7 text-slate-900"
                id={dialogHeadingId}
              >
                {title}
              </h2>
              {description && (
                <p className="mt-1 text-sm leading-5 text-slate-600">
                  {description}
                </p>
              )}
            </div>
            <div
              aria-label={`${title} chart actions`}
              className="ml-auto flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white p-1"
              role="group"
            >
              {headerActions}
              <button
                aria-label={`Close ${title} maximized view`}
                autoFocus
                className="inline-flex min-h-9 min-w-9 cursor-pointer items-center justify-center rounded text-sky-800 hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-sky-700"
                onClick={closeDialog}
                type="button"
              >
                <X aria-hidden="true" size={20} />
              </button>
            </div>
          </div>
          {isExpanded && renderChart(true)}
        </dialog>
      )}
    </>
  );
}
