import { FileIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PdfUploadEmptyStateProps = {
  description?: string;
  isPdfDropActive?: boolean;
  onOpenFile: () => void;
  title?: string;
};

export function PdfUploadEmptyState({
  description = "Add text, images and signatures, fill forms, compress, organize pages, and more. Files stay in your browser.",
  isPdfDropActive = false,
  onOpenFile,
  title = "Open a PDF to start",
}: PdfUploadEmptyStateProps) {
  return (
    <div
      className={cn(
        "mx-auto flex flex-col gap-5 min-h-105 w-full max-w-xl items-center justify-center rounded-lg border border-dashed border-border bg-toolbar/70 px-8 text-center transition-colors",
        isPdfDropActive && "border-primary bg-primary/10",
      )}
    >
      <div
        className={cn(
          "grid size-12 place-items-center rounded-lg border bg-toolbar-button text-muted-foreground transition-colors",
          isPdfDropActive &&
            "border-primary/30 bg-primary text-primary-foreground",
        )}
      >
        <FileIcon aria-hidden="true" />
      </div>
      <div className="flex flex-col gap-2">
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="flex flex-col gap-1.5 items-center">
        <Button onClick={onOpenFile} type="button">
          Open PDF
        </Button>
        <Button asChild size="sm" variant="link">
          <a href="/about">About this editor</a>
        </Button>
      </div>
    </div>
  );
}
