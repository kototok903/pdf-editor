import { FileDownIcon } from "lucide-react";
import { memo, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Tooltip } from "@/components/ui/tooltip";
import { pdfCompressionPresets } from "@/features/pdf-compression/compression-presets";
import type { PdfCompressionPresetId } from "@/features/pdf-compression/compression-types";
import { isAgplCompressionEnabled } from "@/lib/is-agpl-enabled";

type CompressPdfDialogProps = {
  isExporting: boolean;
  onExportPdf: (presetId: PdfCompressionPresetId) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
};

export const CompressPdfDialog = memo(function CompressPdfDialog({
  isExporting,
  onExportPdf,
  onOpenChange,
  open,
}: CompressPdfDialogProps) {
  const presets = useMemo(
    () =>
      pdfCompressionPresets.map((preset) => ({
        ...preset,
        isAvailable: preset.license !== "agpl" || isAgplCompressionEnabled(),
      })),
    [],
  );
  const [selectedPresetId, setSelectedPresetId] =
    useState<PdfCompressionPresetId>(() =>
      isAgplCompressionEnabled() ? "lossy-1" : "lossless",
    );
  const selectedPresetAvailable =
    presets.find((preset) => preset.id === selectedPresetId)?.isAvailable ??
    false;

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Compress PDF</DialogTitle>
          <DialogDescription>Choose a compression mode.</DialogDescription>
        </DialogHeader>

        <RadioGroup
          className="gap-2"
          onValueChange={(value) =>
            setSelectedPresetId(value as PdfCompressionPresetId)
          }
          value={selectedPresetId}
        >
          {presets
            .filter((preset) => preset.id !== "original")
            .map((preset) => {
              const fieldId = `compression-preset-${preset.id}`;
              const isAgplUnavailable =
                preset.license === "agpl" && !preset.isAvailable;

              return (
                <Tooltip
                  tooltip="Available only in AGPL-enabled builds."
                  side="right"
                  disabled={!isAgplUnavailable}
                >
                  <FieldLabel
                    className={isAgplUnavailable ? "opacity-60" : undefined}
                    htmlFor={fieldId}
                    key={preset.id}
                  >
                    <Field
                      data-disabled={isAgplUnavailable}
                      orientation="horizontal"
                    >
                      <FieldContent>
                        <FieldTitle>{preset.label}</FieldTitle>
                        <FieldDescription>
                          {preset.description}
                        </FieldDescription>
                      </FieldContent>
                      <RadioGroupItem
                        disabled={isExporting || isAgplUnavailable}
                        id={fieldId}
                        value={preset.id}
                      />
                    </Field>
                  </FieldLabel>
                </Tooltip>
              );
            })}
        </RadioGroup>

        <DialogFooter>
          <Button
            disabled={isExporting}
            onClick={() => onOpenChange(false)}
            type="button"
            variant="outline"
          >
            Cancel
          </Button>
          <Button
            disabled={isExporting || !selectedPresetAvailable}
            onClick={() => onExportPdf(selectedPresetId)}
            type="button"
          >
            <FileDownIcon aria-hidden="true" />
            {isExporting ? "Exporting..." : "Export compressed PDF"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
});

CompressPdfDialog.displayName = "CompressPdfDialog";
