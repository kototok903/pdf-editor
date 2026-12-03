import {
  type CSSProperties,
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import Moveable, {
  type OnDrag,
  type OnDragStart,
  type OnResize,
  type OnResizeStart,
  type OnRotate,
  type OnRotateStart,
} from "react-moveable";

import { OverlayBox } from "@/features/editor/components/OverlayBox";
import type {
  EditorOverlay,
  ImageAsset,
  PdfRect,
  TextOverlayPatch,
  ViewportRect,
} from "@/features/editor/editor-types";
import {
  getOverlayRotationDegrees,
  isRotatableOverlay,
} from "@/features/editor/lib/overlay-capabilities";
import {
  clampMovedOverlayRect,
  createImageOverlayRectAtPoint,
  createMarkOverlayRectAtPoint,
  createOverlayRectAtPoint,
  createRectFromDragPoints,
  normalizeRotationDegrees,
  pdfRectToViewportRect,
  viewportRectToPdfRect,
} from "@/features/editor/lib/overlay-coordinate-utils";
import { isPlatformModKey } from "@/lib/platform-utils";
import { cn } from "@/lib/utils";

type OverlayLayerProps = {
  activeImageAsset: ImageAsset | null;
  activeSignatureAsset: ImageAsset | null;
  editingOverlayId: string | null;
  imageAssetById: ReadonlyMap<string, ImageAsset>;
  isImageToolActive: boolean;
  isMarkToolActive: boolean;
  isSignatureToolActive: boolean;
  isTextToolActive: boolean;
  isWhiteoutToolActive: boolean;
  onCancelActiveTool: () => void;
  onClearSelection: () => void;
  onEditOverlay: (overlayId: string | null) => void;
  onPlaceImageOverlay: (pageNumber: number, rect: PdfRect) => void;
  onPlaceMarkOverlay: (pageNumber: number, rect: PdfRect) => void;
  onPlaceSignatureOverlay: (pageNumber: number, rect: PdfRect) => void;
  onPlaceTextOverlay: (pageNumber: number, rect: PdfRect) => void;
  onPlaceWhiteoutOverlay: (pageNumber: number, rect: PdfRect) => void;
  onSelectOverlay: (overlayId: string) => void;
  onUpdateTextOverlay: (overlayId: string, patch: TextOverlayPatch) => void;
  onUpdateOverlayRect: (overlayId: string, rect: PdfRect) => void;
  onUpdateOverlayRotation: (overlayId: string, rotationDegrees: number) => void;
  pageOverlays: EditorOverlay[];
  pageNumber: number;
  scale: number;
  selectedOverlayId: string | null;
  whiteoutColor: string;
};

type WhiteoutDraft = {
  currentPoint: { x: number; y: number };
  pageSize: { height: number; width: number };
  pointerId: number;
  startPoint: { x: number; y: number };
};

type TransformDraft = {
  overlayId: string;
  rect: ViewportRect;
};

type MoveableEventData = {
  overlayId?: string;
  overlayType?: EditorOverlay["type"];
  rotationDegrees?: number;
  startRect?: ViewportRect;
  startRotationDegrees?: number;
};

export const OverlayLayer = memo(function OverlayLayer({
  activeImageAsset,
  activeSignatureAsset,
  editingOverlayId,
  imageAssetById,
  isImageToolActive,
  isMarkToolActive,
  isSignatureToolActive,
  isTextToolActive,
  isWhiteoutToolActive,
  onCancelActiveTool,
  onClearSelection,
  onEditOverlay,
  onPlaceImageOverlay,
  onPlaceMarkOverlay,
  onPlaceSignatureOverlay,
  onPlaceTextOverlay,
  onPlaceWhiteoutOverlay,
  onSelectOverlay,
  onUpdateTextOverlay,
  onUpdateOverlayRect,
  onUpdateOverlayRotation,
  pageOverlays,
  pageNumber,
  scale,
  selectedOverlayId,
  whiteoutColor,
}: OverlayLayerProps) {
  const [whiteoutDraft, setWhiteoutDraft] = useState<WhiteoutDraft | null>(
    null,
  );
  const [liveTextResizeRects, setLiveTextResizeRects] = useState<
    Record<string, ViewportRect>
  >({});
  const [selectedOverlayElement, setSelectedOverlayElement] =
    useState<HTMLDivElement | null>(null);
  const [isPageSnapBypassed, setIsPageSnapBypassed] = useState(false);
  const moveableRef = useRef<Moveable | null>(null);
  const overlayLayerRef = useRef<HTMLDivElement | null>(null);
  const skipClickSelectionOverlayIdRef = useRef<string | null>(null);
  const transformDraftRef = useRef<TransformDraft | null>(null);
  const selectedOverlay =
    pageOverlays.find((overlay) => overlay.id === selectedOverlayId) ?? null;
  const selectedViewportRect = selectedOverlay
    ? (liveTextResizeRects[selectedOverlay.id] ??
      pdfRectToViewportRect(selectedOverlay.rect, scale))
    : null;
  const isPlacingOverlay =
    isImageToolActive ||
    isMarkToolActive ||
    isSignatureToolActive ||
    isTextToolActive ||
    isWhiteoutToolActive;
  const whiteoutDraftRect = whiteoutDraft
    ? createRectFromDragPoints(
        whiteoutDraft.startPoint,
        whiteoutDraft.currentPoint,
        whiteoutDraft.pageSize,
      )
    : null;
  const isSelectedOverlayEditing =
    Boolean(selectedOverlay) && selectedOverlay?.id === editingOverlayId;
  const canTransformSelectedOverlay =
    Boolean(selectedOverlay) && !isPlacingOverlay && !isSelectedOverlayEditing;
  const canResizeSelectedOverlay =
    canTransformSelectedOverlay && selectedOverlay
      ? canResizeOverlay(selectedOverlay)
      : false;
  const selectedRenderDirections = selectedOverlay
    ? getMoveableRenderDirections(selectedOverlay)
    : [];
  const selectedKeepRatio = selectedOverlay
    ? shouldKeepOverlayAspectRatio(selectedOverlay)
    : false;
  const selectedRotationDegrees = getOverlayRotationDegrees(selectedOverlay);
  const canRotateSelectedOverlay =
    canTransformSelectedOverlay && isRotatableOverlay(selectedOverlay);
  const selectedMoveableStyle = getMoveableHandleOffsetStyle(
    selectedRotationDegrees,
  );
  const selectedSnappable = getMoveableSnappable({
    canRotate: canRotateSelectedOverlay,
    canSnapToPage: canTransformSelectedOverlay && !isPageSnapBypassed,
  });
  const selectedSnapDirections =
    selectedOverlay?.type === "text"
      ? textPageSnapDirections
      : defaultPageSnapDirections;
  const textTransformTargetRect =
    selectedOverlay?.type === "text" && selectedViewportRect
      ? getTextTransformTargetRect(
          selectedViewportRect,
          selectedOverlay.fontSize,
          scale,
        )
      : null;

  function commitTransformDraft() {
    const draft = transformDraftRef.current;

    if (!draft) {
      return;
    }

    const pageSize = getPageSizeFromElement(selectedOverlayElement, scale);

    onUpdateOverlayRect(
      draft.overlayId,
      clampMovedOverlayRect(
        viewportRectToPdfRect(draft.rect, scale),
        pageSize,
        minVisibleOverlayViewportSize / scale,
        selectedRotationDegrees,
      ),
    );
    transformDraftRef.current = null;
    requestAnimationFrame(() => {
      moveableRef.current?.updateRect();
    });
  }

  function getSelectedViewportRect() {
    if (!selectedOverlay) {
      return null;
    }

    return selectedViewportRect;
  }

  const setSelectedOverlayRef = useCallback(
    (element: HTMLDivElement | null) => {
      setSelectedOverlayElement(element);
    },
    [],
  );
  const handleTextChange = useCallback(
    (overlayId: string, text: string) => {
      onUpdateTextOverlay(overlayId, { text });
    },
    [onUpdateTextOverlay],
  );
  const handleTextHeightChange = useCallback(
    (overlayId: string, viewportHeight: number) => {
      const overlay = pageOverlays.find(
        (pageOverlay) => pageOverlay.id === overlayId,
      );

      if (overlay?.type !== "text" || viewportHeight <= 0) {
        return;
      }

      const liveRect = liveTextResizeRects[overlayId];

      if (liveRect) {
        if (Math.abs(liveRect.height - viewportHeight) < 0.5) {
          return;
        }

        if (transformDraftRef.current?.overlayId === overlayId) {
          transformDraftRef.current = {
            ...transformDraftRef.current,
            rect: {
              ...transformDraftRef.current.rect,
              height: viewportHeight,
            },
          };
        }

        const nextLiveRect = {
          ...liveRect,
          height: viewportHeight,
        };

        flushSync(() => {
          setLiveTextResizeRects((currentRects) => {
            const currentRect = currentRects[overlayId];

            if (!currentRect) {
              return currentRects;
            }

            if (Math.abs(currentRect.height - viewportHeight) < 0.5) {
              return currentRects;
            }

            return {
              ...currentRects,
              [overlayId]: nextLiveRect,
            };
          });
        });
        moveableRef.current?.updateRect();
        return;
      }

      const nextHeight = viewportHeight / scale;

      if (Math.abs(overlay.rect.height - nextHeight) < 0.5 / scale) {
        return;
      }

      onUpdateTextOverlay(overlayId, {
        rect: {
          ...overlay.rect,
          height: nextHeight,
        },
      });
      requestAnimationFrame(() => {
        moveableRef.current?.updateRect();
      });
    },
    [liveTextResizeRects, onUpdateTextOverlay, pageOverlays, scale],
  );

  useEffect(() => {
    if (!canTransformSelectedOverlay) {
      return;
    }

    function syncPageSnapBypass(event: KeyboardEvent) {
      setIsPageSnapBypassed(isPlatformModKey(event));
    }

    function resetPageSnapBypass() {
      setIsPageSnapBypassed(false);
    }

    window.addEventListener("keydown", syncPageSnapBypass);
    window.addEventListener("keyup", syncPageSnapBypass);
    window.addEventListener("blur", resetPageSnapBypass);

    return () => {
      window.removeEventListener("keydown", syncPageSnapBypass);
      window.removeEventListener("keyup", syncPageSnapBypass);
      window.removeEventListener("blur", resetPageSnapBypass);
      setIsPageSnapBypassed(false);
    };
  }, [canTransformSelectedOverlay]);

  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      moveableRef.current?.updateRect();
    });

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [
    editingOverlayId,
    isPlacingOverlay,
    scale,
    selectedRotationDegrees,
    selectedOverlay?.rect.height,
    selectedOverlay?.rect.width,
    selectedOverlay?.rect.x,
    selectedOverlay?.rect.y,
    selectedOverlayElement,
    selectedOverlayId,
  ]);

  return (
    <div
      data-overlay-layer-page={pageNumber}
      className={getOverlayLayerClassName({
        isImageToolActive,
        isMarkToolActive,
        isSignatureToolActive,
        isTextToolActive,
        isWhiteoutToolActive,
      })}
      ref={overlayLayerRef}
      style={selectedMoveableStyle}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          const bounds = event.currentTarget.getBoundingClientRect();
          const pageSize = {
            height: bounds.height / scale,
            width: bounds.width / scale,
          };
          const point = {
            x: (event.clientX - bounds.left) / scale,
            y: (event.clientY - bounds.top) / scale,
          };
          const viewportPoint = {
            x: event.clientX - bounds.left,
            y: event.clientY - bounds.top,
          };

          if (isWhiteoutToolActive) {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            setWhiteoutDraft({
              currentPoint: viewportPoint,
              pageSize: getViewportPageSizeFromElement(event.currentTarget),
              pointerId: event.pointerId,
              startPoint: viewportPoint,
            });
            return;
          }

          if (isImageToolActive && activeImageAsset) {
            event.preventDefault();
            onPlaceImageOverlay(
              pageNumber,
              createImageOverlayRectAtPoint(point, pageSize, activeImageAsset),
            );
            return;
          }

          if (isMarkToolActive) {
            event.preventDefault();
            onPlaceMarkOverlay(
              pageNumber,
              createMarkOverlayRectAtPoint(point, pageSize),
            );
            return;
          }

          if (isSignatureToolActive && activeSignatureAsset) {
            event.preventDefault();
            onPlaceSignatureOverlay(
              pageNumber,
              createImageOverlayRectAtPoint(
                point,
                pageSize,
                activeSignatureAsset,
              ),
            );
            return;
          }

          if (isTextToolActive) {
            event.preventDefault();
            onPlaceTextOverlay(
              pageNumber,
              createOverlayRectAtPoint(point, pageSize),
            );
            return;
          }

          onClearSelection();
          onEditOverlay(null);
        }
      }}
      onPointerMove={(event) => {
        if (
          !whiteoutDraft ||
          event.pointerId !== whiteoutDraft.pointerId ||
          !(event.currentTarget instanceof HTMLElement)
        ) {
          return;
        }

        const bounds = event.currentTarget.getBoundingClientRect();

        setWhiteoutDraft({
          ...whiteoutDraft,
          currentPoint: {
            x: event.clientX - bounds.left,
            y: event.clientY - bounds.top,
          },
        });
      }}
      onPointerUp={(event) => {
        if (
          !whiteoutDraft ||
          event.pointerId !== whiteoutDraft.pointerId ||
          !(event.currentTarget instanceof HTMLElement)
        ) {
          return;
        }

        event.preventDefault();
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }

        const bounds = event.currentTarget.getBoundingClientRect();
        const draftRect = createRectFromDragPoints(
          whiteoutDraft.startPoint,
          {
            x: event.clientX - bounds.left,
            y: event.clientY - bounds.top,
          },
          getViewportPageSizeFromElement(event.currentTarget),
        );
        setWhiteoutDraft(null);

        if (
          draftRect.width >= minWhiteoutViewportSideSize &&
          draftRect.height >= minWhiteoutViewportSideSize
        ) {
          onPlaceWhiteoutOverlay(
            pageNumber,
            viewportRectToPdfRect(draftRect, scale),
          );
          return;
        }

        onCancelActiveTool();
      }}
      onPointerCancel={(event) => {
        if (!whiteoutDraft || event.pointerId !== whiteoutDraft.pointerId) {
          return;
        }

        setWhiteoutDraft(null);
        onCancelActiveTool();
      }}
    >
      {whiteoutDraftRect && (
        <div
          className="pointer-events-none absolute border border-primary ring-2 ring-primary/25"
          style={{
            backgroundColor: whiteoutColor,
            height: whiteoutDraftRect.height,
            left: whiteoutDraftRect.x,
            opacity: 0.85,
            top: whiteoutDraftRect.y,
            width: whiteoutDraftRect.width,
          }}
        />
      )}
      {pageOverlays.map((overlay) => {
        const viewportRect =
          liveTextResizeRects[overlay.id] ??
          pdfRectToViewportRect(overlay.rect, scale);
        const isSelected = overlay.id === selectedOverlayId;
        const isEditing = overlay.id === editingOverlayId;

        return (
          <div
            className="absolute"
            data-editor-overlay-id={overlay.id}
            key={overlay.id}
            onClick={(event) => {
              event.stopPropagation();
              if (skipClickSelectionOverlayIdRef.current === overlay.id) {
                skipClickSelectionOverlayIdRef.current = null;
                return;
              }

              if (!isSelected) {
                onSelectOverlay(overlay.id);
              }

              if (editingOverlayId && editingOverlayId !== overlay.id) {
                onEditOverlay(null);
              }
            }}
            onDoubleClick={(event) => {
              event.stopPropagation();
              onSelectOverlay(overlay.id);
              if (overlay.type === "text") {
                onEditOverlay(overlay.id);
              }
            }}
            onMouseDown={(event) => {
              if (
                event.button === 0 &&
                isSelected &&
                overlay.type === "text" &&
                !isEditing &&
                !isPlacingOverlay &&
                selectedOverlayElement
              ) {
                event.stopPropagation();
                onEditOverlay(null);
                moveableRef.current?.dragStart(
                  event.nativeEvent,
                  selectedOverlayElement,
                );
                return;
              }

              if (
                event.button !== 0 ||
                isSelected ||
                isEditing ||
                isPlacingOverlay
              ) {
                return;
              }

              const nativeEvent = event.nativeEvent;

              skipClickSelectionOverlayIdRef.current = overlay.id;
              onSelectOverlay(overlay.id);
              onEditOverlay(null);
              if (overlay.type === "text") {
                void moveableRef.current?.waitToChangeTarget().then(() => {
                  const textTarget = overlayLayerRef.current?.querySelector(
                    `[data-editor-text-transform-target="${overlay.id}"]`,
                  );

                  if (textTarget instanceof HTMLDivElement) {
                    setSelectedOverlayElement(textTarget);
                    moveableRef.current?.dragStart(nativeEvent, textTarget);
                  }
                });
                return;
              }

              const target = event.currentTarget;

              setSelectedOverlayElement(target);
              void moveableRef.current?.waitToChangeTarget().then(() => {
                moveableRef.current?.dragStart(nativeEvent, target);
              });
            }}
            ref={
              isSelected && overlay.type !== "text"
                ? setSelectedOverlayRef
                : undefined
            }
            style={{
              cursor: isPlacingOverlay || isEditing ? undefined : "all-scroll",
              height: viewportRect.height,
              left: viewportRect.x,
              pointerEvents: isPlacingOverlay ? "none" : "auto",
              top: viewportRect.y,
              transform: getOverlayTransform(overlay),
              transformOrigin: "center center",
              width: viewportRect.width,
            }}
          >
            <OverlayBox
              imageAssetById={imageAssetById}
              isEditing={isEditing}
              isSelected={isSelected}
              onTextHeightChange={handleTextHeightChange}
              onTextChange={handleTextChange}
              overlay={overlay}
              scale={scale}
              viewportRect={viewportRect}
            />
          </div>
        );
      })}
      {selectedOverlay?.type === "text" && textTransformTargetRect && (
        <div
          aria-hidden
          className="pointer-events-none absolute opacity-0"
          data-editor-text-transform-target={selectedOverlay.id}
          ref={setSelectedOverlayRef}
          style={{
            height: textTransformTargetRect.height,
            left: textTransformTargetRect.x,
            top: textTransformTargetRect.y,
            width: textTransformTargetRect.width,
          }}
        />
      )}
      <Moveable
        className={cn(
          "editor-moveable-controls",
          selectedOverlay?.type === "text" && "editor-text-moveable-controls",
          getMoveableCursorClassName(selectedRotationDegrees),
        )}
        container={null}
        draggable={canTransformSelectedOverlay}
        edge={false}
        elementSnapDirections={false}
        flushSync={flushSync}
        horizontalGuidelines={pageSnapGuidelines}
        isDisplaySnapDigit={false}
        keepRatio={selectedKeepRatio}
        onDrag={(event: OnDrag) => {
          const datas = event.datas as MoveableEventData;

          if (!datas.overlayId || !datas.startRect) {
            return;
          }

          const nextRect = clampViewportOverlayRect(
            {
              ...datas.startRect,
              x: datas.startRect.x + event.beforeDist[0],
              y: datas.startRect.y + event.beforeDist[1],
            },
            event.target,
            scale,
            datas.rotationDegrees,
          );
          const nextDraft = {
            overlayId: datas.overlayId,
            rect: nextRect,
          };

          transformDraftRef.current = nextDraft;
          if (datas.overlayType === "text") {
            flushSync(() => {
              setLiveTextResizeRects((currentRects) => ({
                ...currentRects,
                [datas.overlayId!]: nextDraft.rect,
              }));
            });
            moveableRef.current?.updateRect();
            return;
          }

          applyViewportRectToElement(event.target, nextDraft.rect);
        }}
        onDragEnd={() => {
          commitTransformDraft();
          setLiveTextResizeRects({});
        }}
        onDragStart={(event: OnDragStart) => {
          const selectedRect = getSelectedViewportRect();

          if (!selectedOverlay || !selectedRect) {
            return;
          }

          onSelectOverlay(selectedOverlay.id);
          onEditOverlay(null);
          event.datas.overlayId = selectedOverlay.id;
          event.datas.overlayType = selectedOverlay.type;
          event.datas.rotationDegrees =
            getOverlayRotationDegrees(selectedOverlay);
          event.datas.startRect = selectedRect;
        }}
        onRotate={(event: OnRotate) => {
          const datas = event.datas as MoveableEventData;

          if (!datas.overlayId) {
            return;
          }

          applyRotationToElement(
            event.target,
            normalizeRotationDegrees(event.rotation),
          );
          applyMoveableHandleOffsetStyle(
            overlayLayerRef.current,
            event.rotation,
          );
        }}
        onRotateEnd={(event) => {
          const datas = event.datas as MoveableEventData;

          if (!datas.overlayId || datas.startRotationDegrees === undefined) {
            return;
          }

          onUpdateOverlayRotation(
            datas.overlayId,
            normalizeRotationDegrees(
              event.lastEvent?.rotation ?? datas.startRotationDegrees,
            ),
          );
          requestAnimationFrame(() => {
            moveableRef.current?.updateRect();
          });
        }}
        onRotateStart={(event: OnRotateStart) => {
          if (!selectedOverlay) {
            return;
          }

          const rotationDegrees = getOverlayRotationDegrees(selectedOverlay);

          onSelectOverlay(selectedOverlay.id);
          onEditOverlay(null);
          event.set(rotationDegrees);
          applyMoveableHandleOffsetStyle(
            overlayLayerRef.current,
            rotationDegrees,
          );
          event.datas.overlayId = selectedOverlay.id;
          event.datas.startRotationDegrees = rotationDegrees;
        }}
        onResize={(event: OnResize) => {
          const datas = event.datas as MoveableEventData;

          if (!datas.overlayId || !datas.startRect) {
            return;
          }

          const isTextResize = datas.overlayType === "text";
          const currentTextResizeHeight =
            isTextResize &&
            transformDraftRef.current?.overlayId === datas.overlayId
              ? transformDraftRef.current.rect.height
              : datas.startRect.height;
          const nextRect = clampViewportOverlayRect(
            {
              height: isTextResize ? currentTextResizeHeight : event.height,
              width: event.width,
              x: datas.startRect.x + event.drag.beforeDist[0],
              y: isTextResize
                ? datas.startRect.y
                : datas.startRect.y + event.drag.beforeDist[1],
            },
            event.target,
            scale,
            datas.rotationDegrees,
          );
          const nextDraft = {
            overlayId: datas.overlayId,
            rect: nextRect,
          };

          transformDraftRef.current = nextDraft;
          if (isTextResize) {
            flushSync(() => {
              setLiveTextResizeRects((currentRects) => ({
                ...currentRects,
                [datas.overlayId!]: nextDraft.rect,
              }));
            });
            moveableRef.current?.updateRect();
            return;
          }

          applyViewportRectToElement(event.target, nextDraft.rect);
        }}
        onResizeEnd={() => {
          commitTransformDraft();
          setLiveTextResizeRects({});
        }}
        onResizeStart={(event: OnResizeStart) => {
          const selectedRect = getSelectedViewportRect();

          if (!selectedOverlay || !selectedRect) {
            return;
          }

          onSelectOverlay(selectedOverlay.id);
          onEditOverlay(null);
          event.setMin([
            minMoveableSideSize,
            selectedOverlay.type === "text"
              ? selectedRect.height
              : minMoveableSideSize,
          ]);
          event.datas.overlayId = selectedOverlay.id;
          event.datas.overlayType = selectedOverlay.type;
          event.datas.rotationDegrees =
            getOverlayRotationDegrees(selectedOverlay);
          event.datas.startRect = selectedRect;
        }}
        origin={false}
        ref={moveableRef}
        renderDirections={selectedRenderDirections}
        resizable={canResizeSelectedOverlay}
        rotatable={canRotateSelectedOverlay}
        rotationPosition="top"
        snapDirections={selectedSnapDirections}
        snappable={selectedSnappable}
        snapRotationDegrees={snapRotationDegrees}
        snapRotationThreshold={5}
        snapThreshold={pageSnapThresholdPx}
        target={selectedOverlayElement}
        throttleDrag={0}
        throttleRotate={1}
        throttleResize={1}
        verticalGuidelines={pageSnapGuidelines}
        zoom={1}
      />
    </div>
  );
});

OverlayLayer.displayName = "OverlayLayer";

function getOverlayLayerClassName({
  isImageToolActive,
  isMarkToolActive,
  isSignatureToolActive,
  isTextToolActive,
  isWhiteoutToolActive,
}: {
  isImageToolActive: boolean;
  isMarkToolActive: boolean;
  isSignatureToolActive: boolean;
  isTextToolActive: boolean;
  isWhiteoutToolActive: boolean;
}) {
  if (
    isImageToolActive ||
    isMarkToolActive ||
    isSignatureToolActive ||
    isWhiteoutToolActive
  ) {
    return "pointer-events-auto absolute inset-0 z-20 cursor-crosshair";
  }

  if (isTextToolActive) {
    return "pointer-events-auto absolute inset-0 z-20 cursor-text";
  }

  return "pointer-events-none absolute inset-0 z-20";
}

function getViewportPageSizeFromElement(element: Element | null) {
  const bounds = element?.getBoundingClientRect();

  if (!bounds) {
    return { height: 0, width: 0 };
  }

  return {
    height: bounds.height,
    width: bounds.width,
  };
}

const minWhiteoutViewportSideSize = 6;
const minVisibleOverlayViewportSize = 8;
const textOverlayLineHeightMultiplier = 1.25;

function getPageSizeFromEventTarget(
  element: HTMLElement | null,
  scale: number,
) {
  const bounds = element?.getBoundingClientRect();

  if (!bounds) {
    return { height: 0, width: 0 };
  }

  return {
    height: bounds.height / scale,
    width: bounds.width / scale,
  };
}

function canResizeOverlay(overlay: EditorOverlay) {
  return (
    overlay.type === "image" ||
    overlay.type === "mark" ||
    overlay.type === "signature" ||
    overlay.type === "text" ||
    overlay.type === "whiteout"
  );
}

function getMoveableRenderDirections(overlay: EditorOverlay) {
  if (
    overlay.type === "image" ||
    overlay.type === "mark" ||
    overlay.type === "signature"
  ) {
    return ["nw", "ne", "sw", "se"];
  }

  if (overlay.type === "text" || overlay.type === "whiteout") {
    if (overlay.type === "text") {
      return ["e", "w"];
    }

    return ["n", "nw", "ne", "s", "se", "sw", "e", "w"];
  }

  return [];
}

function shouldKeepOverlayAspectRatio(overlay: EditorOverlay) {
  return (
    overlay.type === "image" ||
    overlay.type === "mark" ||
    overlay.type === "signature"
  );
}

function getOverlayTransform(overlay: EditorOverlay) {
  const rotationDegrees = getOverlayRotationDegrees(overlay);

  return rotationDegrees === 0 ? undefined : `rotate(${rotationDegrees}deg)`;
}

function getMoveableCursorClassName(rotationDegrees: number) {
  const cursorRotation = normalizeRotationDegrees(
    Math.round(rotationDegrees / 45) * 45,
  );

  return `editor-moveable-cursor-${cursorRotation}`;
}

type MoveableHandleOffsetStyle = CSSProperties & {
  "--moveable-ne-offset-x": string;
  "--moveable-ne-offset-y": string;
  "--moveable-nw-offset-x": string;
  "--moveable-nw-offset-y": string;
  "--moveable-se-offset-x": string;
  "--moveable-se-offset-y": string;
  "--moveable-sw-offset-x": string;
  "--moveable-sw-offset-y": string;
};

function getMoveableHandleOffsetStyle(
  rotationDegrees: number,
): MoveableHandleOffsetStyle {
  const radians = (normalizeRotationDegrees(rotationDegrees) * Math.PI) / 180;
  const nw = rotateVector(
    -moveableCornerHandleOffset,
    -moveableCornerHandleOffset,
    radians,
  );
  const ne = rotateVector(
    moveableCornerHandleOffset,
    -moveableCornerHandleOffset,
    radians,
  );
  const sw = rotateVector(
    -moveableCornerHandleOffset,
    moveableCornerHandleOffset,
    radians,
  );
  const se = rotateVector(
    moveableCornerHandleOffset,
    moveableCornerHandleOffset,
    radians,
  );

  return {
    "--moveable-ne-offset-x": `${ne.x}px`,
    "--moveable-ne-offset-y": `${ne.y}px`,
    "--moveable-nw-offset-x": `${nw.x}px`,
    "--moveable-nw-offset-y": `${nw.y}px`,
    "--moveable-se-offset-x": `${se.x}px`,
    "--moveable-se-offset-y": `${se.y}px`,
    "--moveable-sw-offset-x": `${sw.x}px`,
    "--moveable-sw-offset-y": `${sw.y}px`,
  };
}

function getTextTransformTargetRect(
  rect: ViewportRect,
  fontSize: number,
  scale: number,
): ViewportRect {
  return {
    ...rect,
    height: fontSize * scale * textOverlayLineHeightMultiplier,
  };
}

function applyMoveableHandleOffsetStyle(
  element: HTMLElement | null,
  rotationDegrees: number,
) {
  if (!element) {
    return;
  }

  const offsetStyle = getMoveableHandleOffsetStyle(rotationDegrees);

  for (const [property, value] of Object.entries(offsetStyle)) {
    element.style.setProperty(property, value);
  }
}

function rotateVector(x: number, y: number, radians: number) {
  return {
    x: x * Math.cos(radians) - y * Math.sin(radians),
    y: x * Math.sin(radians) + y * Math.cos(radians),
  };
}

function getPageSizeFromElement(element: HTMLElement | null, scale: number) {
  return getPageSizeFromEventTarget(element?.parentElement ?? null, scale);
}

function applyViewportRectToElement(
  element: HTMLElement | SVGElement | null,
  rect: ViewportRect,
) {
  if (!(element instanceof HTMLElement)) {
    return;
  }

  element.style.height = `${rect.height}px`;
  element.style.left = `${rect.x}px`;
  element.style.top = `${rect.y}px`;
  element.style.width = `${rect.width}px`;
}

function applyRotationToElement(
  element: HTMLElement | SVGElement,
  rotationDegrees: number,
) {
  if (!(element instanceof HTMLElement)) {
    return;
  }

  element.style.transform =
    rotationDegrees === 0 ? "" : `rotate(${rotationDegrees}deg)`;
  element.style.transformOrigin = "center center";
}

function clampViewportOverlayRect(
  rect: ViewportRect,
  element: HTMLElement | SVGElement,
  scale: number,
  rotationDegrees = 0,
) {
  const pageSize = getPageSizeFromElement(
    element instanceof HTMLElement ? element : null,
    scale,
  );

  return pdfRectToViewportRect(
    clampMovedOverlayRect(
      viewportRectToPdfRect(rect, scale),
      pageSize,
      minVisibleOverlayViewportSize / scale,
      rotationDegrees,
    ),
    scale,
  );
}

const minMoveableSideSize = 8;
const moveableCornerHandleOffset = 6;
const snapRotationDegrees = [0, 45, 90, 135, 180, 225, 270, 315, 360];
const pageSnapGuidelines = ["0%", "50%", "100%"]; // use percentages to not worry about zoom level
const pageSnapThresholdPx = 6;
const defaultPageSnapDirections = {
  bottom: true,
  center: true,
  left: true,
  middle: true,
  right: true,
  top: true,
};
// A hack for Text overlays:
// The text transform target only covers the first line, so its bottom and
// vertical middle don't match the rendered text block.
const textPageSnapDirections = {
  bottom: false,
  center: true,
  left: true,
  middle: false,
  right: true,
  top: true,
};

function getMoveableSnappable({
  canRotate,
  canSnapToPage,
}: {
  canRotate: boolean;
  canSnapToPage: boolean;
}) {
  const snappableAbles = [
    ...(canSnapToPage ? ["draggable", "resizable"] : []),
    ...(canRotate ? ["rotatable"] : []),
  ];

  return snappableAbles.length > 0 ? snappableAbles : false;
}
